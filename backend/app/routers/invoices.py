import secrets

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import forbid, user_booking_ids
from ..database import get_db
from ..deps import get_current_user, require_permission
from ..models import Invoice, InvoiceWaiver, JobCard, Payment, User
from ..permissions import CUSTOMER, has_permission
from ..config import get_settings
from ..schemas import DiscountIn, DueRequestIn, PayInvoiceIn, RefundIn, UpiClaimIn, VoidInvoiceIn, WaiveIn
from ..services import bill_pdf, billing, dues, insurance, invoices, mailer, razorpay
from ..services.common import ServiceError, log_action
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api/invoices", tags=["invoices"])


def _owns(db: Session, user: User, inv: Invoice) -> bool:
    return user.role == CUSTOMER and (
        inv.customer_email.lower() == user.email.lower() or inv.booking_id in set(db.scalars(user_booking_ids(user)))
    )


def _get(db: Session, user: User, ref: str) -> Invoice:
    inv = db.scalar(select(Invoice).where((Invoice.id == ref) | (Invoice.invoice_number == ref)))
    if inv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    if not (has_permission(user, "invoices.view") or _owns(db, user, inv)):
        raise forbid()
    return inv


@router.get("")
def list_invoices(payment_status: str | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = select(Invoice).order_by(Invoice.date.desc(), Invoice.invoice_number.desc())
    if user.role == CUSTOMER:
        q = q.where((func.lower(Invoice.customer_email) == user.email.lower()) | Invoice.booking_id.in_(user_booking_ids(user)))
    elif not has_permission(user, "invoices.view"):
        raise forbid()
    if payment_status:
        q = q.where(func.lower(Invoice.payment_status) == payment_status.lower())
    return _with_promises(db, list(db.scalars(q)), user)


def _with_promises(db: Session, rows: list[Invoice], user: User | None = None) -> list[dict]:
    """Invoices plus `duePromiseDate` when an approved credit is still open, and the insurance claim if any."""
    promises = dues.promise_dates(db, rows)
    customer = user is not None and user.role == CUSTOMER
    out = []
    for inv in rows:
        data = serialize(inv)
        if inv.id in promises:
            data["duePromiseDate"] = promises[inv.id]
        claim = insurance.to_dict(db, insurance.for_booking(db, inv.booking_id), for_customer=customer)
        if claim:
            data["insuranceClaim"] = claim
        out.append(data)
    return out


def _detail(db: Session, inv: Invoice, user: User) -> dict:
    data = _with_promises(db, [inv], user)[0]
    if user.role != CUSTOMER:  # the owner's reasons are internal notes
        data["waivers"] = serialize_many(dues.waivers_for(db, inv))
    data["refunds"] = serialize_many(billing.refunds_for(db, inv))
    return data


@router.get("/{ref}")
def get_invoice(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _detail(db, _get(db, user, ref), user)


def _find(db: Session, ref: str) -> Invoice:
    inv = db.scalar(select(Invoice).where((Invoice.id == ref) | (Invoice.invoice_number == ref)))
    if inv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    return inv


def _mail_customer(background: BackgroundTasks, db: Session, inv: Invoice) -> None:
    if mailer.enabled() and inv.customer_email:
        background.add_task(mailer.send, inv.customer_email, *dues.waiver_message(db, inv))


@router.post("/{ref}/waive")
def waive(ref: str, body: WaiveIn, background: BackgroundTasks,
          owner: User = Depends(require_permission("credit.approve")), db: Session = Depends(get_db)):
    """Owner only: let part (or all) of the balance go as a settlement. Cash figures don't change."""
    inv = _find(db, ref)
    invoices.ensure_not_void(inv)
    dues.waive(db, inv, body.amount, body.reason, owner, body.request_id)
    db.commit()
    _mail_customer(background, db, inv)
    return _detail(db, inv, owner)


@router.post("/{ref}/waivers/{waiver_id}/undo")
def undo_waiver(ref: str, waiver_id: str, background: BackgroundTasks,
                owner: User = Depends(require_permission("credit.approve")), db: Session = Depends(get_db)):
    inv = _find(db, ref)
    waiver = db.get(InvoiceWaiver, waiver_id)
    if waiver is None or waiver.invoice_id != inv.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Waiver not found")
    dues.undo_waiver(db, waiver, owner)
    db.commit()
    _mail_customer(background, db, inv)
    return _detail(db, inv, owner)


@router.get("/{ref}/due-approval")
def latest_due_approval(ref: str, staff: User = Depends(require_permission("invoices.manage", "jobcards.manage")),
                        db: Session = Depends(get_db)):
    """Counter: the open or decided credit request on this bill (null if none), so a reopened dialog resumes it."""
    inv = db.scalar(select(Invoice).where((Invoice.id == ref) | (Invoice.invoice_number == ref)))
    if inv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    approval = dues.latest_for_counter(db, inv)
    return serialize(approval) if approval else None


@router.get("/{ref}/handover-status")
def handover_status(ref: str, staff: User = Depends(require_permission("invoices.manage", "jobcards.manage")),
                    db: Session = Depends(get_db)):
    """Counter: what must be paid or approved before this car goes (this bill + the customer's old dues)."""
    inv = _find(db, ref)
    approval = dues.latest_for_counter(db, inv)
    return {"uncovered": dues.uncovered(db, inv), "totalOwed": dues.total_owed(db, inv),
            "pastDues": dues.past_dues(db, inv), "latestApproval": serialize(approval) if approval else None}


@router.post("/{ref}/due-approval", status_code=status.HTTP_201_CREATED)
def request_due_approval(ref: str, body: DueRequestIn, background: BackgroundTasks,
                         staff: User = Depends(require_permission("invoices.manage", "jobcards.manage")),
                         db: Session = Depends(get_db)):
    """Counter: the customer can't pay everything now; ask the owner to let the car go on credit."""
    # Delivery desk (jobcards.manage) may not hold invoices.view; the permission check above is the gate.
    inv = db.scalar(select(Invoice).where((Invoice.id == ref) | (Invoice.invoice_number == ref)))
    if inv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    invoices.ensure_not_void(inv)
    approval = dues.request(db, inv, body.reason, body.promise_date, "counter", staff)
    db.commit()
    if mailer.enabled():
        for to in dues.approver_emails(db):
            background.add_task(mailer.send, to, *dues.request_email(approval, inv))
    return serialize(approval)


# ------------------------------------------------------------------ bill PDF and share link (services/bill_pdf.py)
@router.get("/{ref}/pdf")
def invoice_pdf(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return bill_pdf.response(db, _get(db, user, ref), "attachment")


@router.post("/{ref}/share-link")
def share_link(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The secret for the public bill link, made the first time anyone shares this bill."""
    inv = _get(db, user, ref)
    if not inv.share_token:
        inv.share_token = secrets.token_urlsafe(24)
        db.commit()
    return {"token": inv.share_token}


@router.post("/{ref}/share-link/renew")
def renew_share_link(ref: str, staff: User = Depends(require_permission("invoices.manage")), db: Session = Depends(get_db)):
    """A fresh link; the old one stops working (e.g. it went to the wrong person)."""
    inv = _get(db, staff, ref)
    inv.share_token = secrets.token_urlsafe(24)
    log_action(db, staff.role, staff.name, "RENEW_BILL_LINK", f"New share link for bill {inv.invoice_number}",
               user_id=staff.id, entity="Invoice", entity_id=inv.id)
    db.commit()
    return {"token": inv.share_token}


# ------------------------------------------------------------------ owner corrections (services/billing.py)
@router.post("/{ref}/void")
def void_invoice(ref: str, body: VoidInvoiceIn, owner: User = Depends(require_permission("invoices.void")),
                 db: Session = Depends(get_db)):
    """Cancel a wrong bill: it stays on record as void and a fresh bill is made at once; payments move to it."""
    inv = _find(db, ref)
    fresh = billing.void_and_reissue(db, inv, body.reason, owner)
    db.commit()
    return {"voided": _detail(db, inv, owner), "replacement": _detail(db, fresh, owner)}


@router.post("/{ref}/refunds", status_code=status.HTTP_201_CREATED)
def record_refund(ref: str, body: RefundIn, owner: User = Depends(require_permission("invoices.void")),
                  db: Session = Depends(get_db)):
    """Money given back to the customer (up to the bill's refund due)."""
    inv = _find(db, ref)
    refund = billing.record_refund(db, inv, body.amount, body.method, body.reference, body.note, owner)
    db.commit()
    return serialize(refund)


@router.post("/{ref}/discount")
def set_discount(ref: str, body: DiscountIn, staff: User = Depends(require_permission("invoices.manage", "discounts.approve")),
                 db: Session = Depends(get_db)):
    """Counter discount on an unpaid bill; above the owner's % limit only with discounts.approve."""
    inv = _find(db, ref)
    billing.set_discount(db, inv, body.amount, body.reason, staff)
    db.commit()
    return _detail(db, inv, staff)


@router.get("/{ref}/payments")
def invoice_payments(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    inv = _get(db, user, ref)
    return serialize_many(db.scalars(select(Payment).where(Payment.invoice_id == inv.id).order_by(Payment.created_at)))


@router.post("/{ref}/pay")
def pay(ref: str, body: PayInvoiceIn, staff: User = Depends(require_permission("invoices.manage")), db: Session = Depends(get_db)):
    """Staff record a payment taken at the workshop. Customers pay with /upi-claim (verified by staff) or Razorpay."""
    inv = _get(db, staff, ref)
    invoices.pay_invoice(db, inv, body.method, body.amount, body.transaction_id, staff.name, actor_role=staff.role)
    db.commit()
    return {"success": True, "invoice": serialize(inv), "message": f"Payment recorded: ₹{inv.paid_amount:,} paid"}


OFFLINE_MESSAGE = "Online payment is switched off. Please pay at handover: cash or UPI to our driver or at the workshop."


def _online_only() -> None:
    if not get_settings().online_payments:
        raise ServiceError(OFFLINE_MESSAGE, 409)


def _payer(db: Session, user: User, inv: Invoice) -> None:
    if not (_owns(db, user, inv) or has_permission(user, "invoices.manage")):
        raise forbid()


@router.post("/{ref}/upi-claim", status_code=status.HTTP_201_CREATED)
def upi_claim(ref: str, body: UpiClaimIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """'I paid by UPI, here is the UTR.' Creates a pending payment; the invoice changes only when staff verify it."""
    _online_only()
    inv = _get(db, user, ref)
    _payer(db, user, inv)
    payment = invoices.claim_upi(db, inv, body.utr, body.amount, user.name)
    db.commit()
    return serialize(payment)


@router.post("/{ref}/razorpay/order")
def razorpay_order(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    _online_only()
    if not razorpay.enabled():
        raise ServiceError("Online card/UPI checkout is not set up for this garage. Please pay by UPI.", 409)
    inv = _get(db, user, ref)
    _payer(db, user, inv)
    remaining = inv.remaining_amount if inv.remaining_amount is not None else inv.total - (inv.paid_amount or 0)
    if remaining <= 0 or invoices.is_closed(inv):
        raise ServiceError("Invoice is already fully paid", 409)
    if db.scalar(select(Payment.id).where(Payment.invoice_id == inv.id, Payment.gateway == "upi", Payment.status == "pending")):
        raise ServiceError("A UPI payment for this invoice is waiting for the garage to confirm it", 409)
    order = razorpay.create_order(remaining * 100, inv.invoice_number, {"invoice_id": inv.id})
    invoices.start_gateway_payment(db, inv, order["id"], remaining, user.name)
    db.commit()
    return {
        "orderId": order["id"], "amount": remaining * 100, "currency": "INR", "keyId": get_settings().razorpay_key_id,
        "invoiceNumber": inv.invoice_number,
        "prefill": {"name": inv.customer_name, "email": inv.customer_email, "contact": inv.customer_phone},
    }


@router.post("/from-booking/{booking_id}", status_code=status.HTTP_201_CREATED)
def generate_from_booking(booking_id: str, admin: User = Depends(require_permission("invoices.manage")), db: Session = Depends(get_db)):
    from ..services import bookings as booking_service

    booking = booking_service.get_booking(db, booking_id)
    inv = invoices.create_from_booking(db, booking)
    db.commit()
    return serialize(inv)
