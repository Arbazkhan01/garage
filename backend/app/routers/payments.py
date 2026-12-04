"""Payment queue for staff (verify / reject UPI claims), Razorpay checkout callback and webhook."""
import json

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..access import forbid
from ..config import get_settings
from ..database import get_db
from ..deps import get_current_user, require_permission
from ..models import Booking, Invoice, Payment, User
from ..permissions import has_permission
from ..schemas import RazorpayVerifyIn, RejectPaymentIn
from ..services import dues, invoices, razorpay
from ..utils import serialize
from .invoices import _owns as owns_invoice

router = APIRouter(prefix="/api", tags=["payments"])
_manager = require_permission("invoices.manage")


@router.get("/payments/config")
def payment_config():
    """Public: which ways to pay are switched on. The key id is public by design (Checkout needs it)."""
    online = get_settings().online_payments
    out = {"online": online, "upi": online, "razorpay": online and razorpay.enabled()}
    if out["razorpay"]:
        out["razorpayKeyId"] = get_settings().razorpay_key_id
    return out


def _row(payment: Payment, invoice: Invoice | None, booking: Booking | None = None) -> dict:
    data = serialize(payment)
    if invoice:
        data.update(invoiceNumber=invoice.invoice_number, customerName=invoice.customer_name,
                    customerPhone=invoice.customer_phone, bookingId=invoice.booking_id, invoiceTotal=invoice.total)
    elif booking:  # advance taken before the bill existed
        data.update(customerName=booking.customer_name, customerPhone=booking.customer_phone, bookingId=booking.id)
    if payment.gateway == "driver":
        data["collectedBy"] = payment.payer_name
    return data


@router.get("/payments")
def list_payments(wanted: str | None = Query(default=None, alias="status"), user: User = Depends(require_permission("invoices.view")),
                  db: Session = Depends(get_db)):
    q = (
        select(Payment, Invoice, Booking)
        .outerjoin(Invoice, Invoice.id == Payment.invoice_id)
        .outerjoin(Booking, Booking.id == Payment.booking_id)
        .order_by(Payment.created_at.desc())
    )
    if wanted:
        q = q.where(Payment.status == wanted)
    return [_row(p, inv, b) for p, inv, b in db.execute(q.limit(200))]


# Must be registered before /payments/{payment_id}/... or "razorpay" would be taken as a payment id.
@router.post("/payments/razorpay/verify")
def razorpay_verify(body: RazorpayVerifyIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Called by the browser after Checkout succeeds. Trusted only because of the HMAC signature."""
    payment = db.scalar(select(Payment).where(Payment.gateway_order_id == body.order_id, Payment.gateway == "razorpay"))
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Unknown Razorpay order")
    inv = db.get(Invoice, payment.invoice_id)
    if not (owns_invoice(db, user, inv) or has_permission(user, "invoices.manage")):
        raise forbid()
    if not razorpay.checkout_signature_ok(body.order_id, body.payment_id, body.signature):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Payment signature check failed; the invoice was not marked paid")
    inv = invoices.capture_gateway_payment(db, payment, body.payment_id, "checkout")
    db.commit()
    return {"success": True, "invoice": serialize(inv)}


def _get(db: Session, payment_id: str) -> Payment:
    payment = db.get(Payment, payment_id)
    if payment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Payment not found")
    return payment


@router.post("/payments/{payment_id}/verify")
def verify(payment_id: str, staff: User = Depends(_manager), db: Session = Depends(get_db)):
    payment = _get(db, payment_id)
    inv = invoices.verify_payment(db, payment, staff.role, staff.name)
    db.commit()
    return {"payment": _row(payment, inv, db.get(Booking, payment.booking_id) if payment.booking_id else None),
            "invoice": serialize(inv) if inv else None}


@router.post("/payments/{payment_id}/reject")
def reject(payment_id: str, body: RejectPaymentIn, staff: User = Depends(_manager), db: Session = Depends(get_db)):
    payment = _get(db, payment_id)
    inv = invoices.reject_payment(db, payment, body.reason.strip(), staff.role, staff.name)
    if inv is not None and payment.gateway == "driver":
        dues.after_driver_money_rejected(db, inv, payment, staff)
    db.commit()
    return {"payment": _row(payment, inv, db.get(Booking, payment.booking_id) if payment.booking_id else None),
            "invoice": serialize(inv) if inv else None}


@router.post("/webhooks/razorpay")
async def razorpay_webhook(request: Request, db: Session = Depends(get_db)):
    """payment.captured from Razorpay: settles the invoice even if the customer closed the browser mid-payment."""
    raw = await request.body()
    if not razorpay.webhook_signature_ok(raw, request.headers.get("X-Razorpay-Signature", "")):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid webhook signature")
    event = json.loads(raw or b"{}")
    if event.get("event") != "payment.captured":
        return {"ignored": True}
    entity = (((event.get("payload") or {}).get("payment") or {}).get("entity")) or {}
    payment = db.scalar(select(Payment).where(Payment.gateway_order_id == entity.get("order_id"), Payment.gateway == "razorpay"))
    if payment is None:
        return {"ignored": True}  # not one of ours (or an order created elsewhere)
    invoices.capture_gateway_payment(db, payment, entity.get("id", ""), "webhook")
    db.commit()
    return {"ok": True}
