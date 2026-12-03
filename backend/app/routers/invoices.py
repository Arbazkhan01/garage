from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import forbid, user_booking_ids
from ..database import get_db
from ..deps import get_current_user, require_permission
from ..models import Invoice, JobCard, Payment, User
from ..permissions import CUSTOMER, has_permission
from ..schemas import PayInvoiceIn
from ..services import invoices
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
    return serialize_many(db.scalars(q))


@router.get("/{ref}")
def get_invoice(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return serialize(_get(db, user, ref))


@router.get("/{ref}/payments")
def invoice_payments(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    inv = _get(db, user, ref)
    return serialize_many(db.scalars(select(Payment).where(Payment.invoice_id == inv.id).order_by(Payment.created_at)))


@router.post("/{ref}/pay")
def pay(ref: str, body: PayInvoiceIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Payments are simulated (no gateway). The customer pays their own invoice; staff with invoices.manage
    record payments at the counter. 'Cash at Counter' is staff-only."""
    inv = _get(db, user, ref)
    staff_ok = has_permission(user, "invoices.manage")
    if not (staff_ok or _owns(db, user, inv)) or (body.method == "Cash at Counter" and not staff_ok):
        raise forbid()
    invoices.pay_invoice(db, inv, body.method, body.amount, body.transaction_id, user.name)
    jc = db.scalar(select(JobCard).where(JobCard.booking_id == inv.booking_id))
    if jc and inv.payment_status == "paid":
        jc.payment_status = "PAID"
    elif jc:
        jc.payment_status = "PARTIAL"
    db.commit()
    return {"success": True, "invoice": serialize(inv), "message": f"Payment processed: ₹{inv.paid_amount:,} paid"}


@router.post("/from-booking/{booking_id}", status_code=status.HTTP_201_CREATED)
def generate_from_booking(booking_id: str, admin: User = Depends(require_permission("invoices.manage")), db: Session = Depends(get_db)):
    from ..services import bookings as booking_service

    booking = booking_service.get_booking(db, booking_id)
    inv = invoices.create_from_booking(db, booking)
    db.commit()
    return serialize(inv)
