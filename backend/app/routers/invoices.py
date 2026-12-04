from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import forbid, user_booking_ids
from ..database import get_db
from ..deps import get_current_user, require_permission
from ..models import Invoice, JobCard, Payment, User
from ..permissions import CUSTOMER, has_permission
from ..config import get_settings
from ..schemas import DueRequestIn, PayInvoiceIn, UpiClaimIn
from ..services import dues, invoices, mailer, razorpay
from ..services.common import ServiceError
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
    return _with_promises(db, list(db.scalars(q)))


def _with_promises(db: Session, rows: list[Invoice]) -> list[dict]:
    """Invoices plus `duePromiseDate` when an approved udhaar is still open."""
    promises = dues.promise_dates(db, rows)
    out = []
    for inv in rows:
        data = serialize(inv)
        if inv.id in promises:
            data["duePromiseDate"] = promises[inv.id]
        out.append(data)
    return out


@router.get("/{ref}")
def get_invoice(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _with_promises(db, [_get(db, user, ref)])[0]


@router.get("/{ref}/due-approval")
def latest_due_approval(ref: str, staff: User = Depends(require_permission("invoices.manage", "jobcards.manage")),
                        db: Session = Depends(get_db)):
    """Counter: the open or decided udhaar request on this bill (null if none), so a reopened dialog resumes it."""
    inv = db.scalar(select(Invoice).where((Invoice.id == ref) | (Invoice.invoice_number == ref)))
    if inv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    approval = dues.latest_for_counter(db, inv)
    return serialize(approval) if approval else None


@router.post("/{ref}/due-approval", status_code=status.HTTP_201_CREATED)
def request_due_approval(ref: str, body: DueRequestIn, background: BackgroundTasks,
                         staff: User = Depends(require_permission("invoices.manage", "jobcards.manage")),
                         db: Session = Depends(get_db)):
    """Counter: the customer can't pay everything now; ask the owner to let the car go on udhaar."""
    # Delivery desk (jobcards.manage) may not hold invoices.view; the permission check above is the gate.
    inv = db.scalar(select(Invoice).where((Invoice.id == ref) | (Invoice.invoice_number == ref)))
    if inv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    approval = dues.request(db, inv, body.reason, body.promise_date, "counter", staff)
    db.commit()
    if mailer.enabled():
        for to in dues.approver_emails(db):
            background.add_task(mailer.send, to, *dues.request_email(approval, inv))
    return serialize(approval)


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
    if remaining <= 0 or inv.payment_status.lower() == "paid":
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
