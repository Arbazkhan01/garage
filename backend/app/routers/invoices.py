from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import forbid, user_booking_ids
from ..database import get_db
from ..deps import get_current_user, require_admin
from ..models import Invoice, JobCard, Payment, User
from ..schemas import PayInvoiceIn
from ..services import invoices
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api/invoices", tags=["invoices"])


def _get(db: Session, user: User, ref: str) -> Invoice:
    inv = db.scalar(select(Invoice).where((Invoice.id == ref) | (Invoice.invoice_number == ref)))
    if inv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Invoice not found")
    if user.role == "customer" and inv.customer_email.lower() != user.email.lower() and inv.booking_id not in set(
        db.scalars(user_booking_ids(user))
    ):
        raise forbid()
    if user.role == "technician":
        raise forbid()
    return inv


@router.get("")
def list_invoices(payment_status: str | None = None, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role == "technician":
        raise forbid()
    q = select(Invoice).order_by(Invoice.date.desc(), Invoice.invoice_number.desc())
    if user.role == "customer":
        q = q.where((func.lower(Invoice.customer_email) == user.email.lower()) | Invoice.booking_id.in_(user_booking_ids(user)))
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
    """Payments are simulated (no gateway). 'Cash at Counter' may only be recorded by an admin."""
    inv = _get(db, user, ref)
    if body.method == "Cash at Counter" and user.role != "admin":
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
def generate_from_booking(booking_id: str, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    from ..services import bookings as booking_service

    booking = booking_service.get_booking(db, booking_id)
    inv = invoices.create_from_booking(db, booking)
    db.commit()
    return serialize(inv)
