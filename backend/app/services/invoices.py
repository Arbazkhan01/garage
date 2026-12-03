"""Invoice generation and payments (port of frontend/src/services/invoiceService.ts)."""
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import GSTIN, SAC_CODE
from ..models import Booking, Invoice, JobCard, Payment, utcnow
from ..utils import iso
from .common import ServiceError, inr, js_round, log_action, new_id, notify_admins, notify_user


def _unique_number(db: Session, number: str) -> str:
    candidate, n = number, 1
    while db.scalar(select(Invoice.id).where(Invoice.invoice_number == candidate)):
        n += 1
        candidate = f"{number}-{n}"
    return candidate


def _tax(taxable: int) -> tuple[int, int, int]:
    cgst = js_round(taxable * 0.09)
    sgst = js_round(taxable * 0.09)
    return cgst, sgst, cgst + sgst


def find_for_booking(db: Session, booking_id: str) -> Invoice | None:
    return db.scalar(select(Invoice).where(Invoice.booking_id == booking_id))


def create_from_booking(db: Session, booking: Booking) -> Invoice:
    existing = find_for_booking(db, booking.id)
    if existing:
        return existing

    pb = booking.price_breakdown
    subtotal = pb["subtotal"]
    discount = pb.get("discountAmount", 0) or 0
    taxable = max(0, subtotal - discount)
    cgst, sgst, gst_total = _tax(taxable)
    total = taxable + gst_total

    items = [
        {"description": f"{booking.service_name} Scheduled Service", "quantity": 1, "rate": pb["serviceBasePrice"], "amount": pb["serviceBasePrice"]},
        {"description": "OEM Factory-Grade Consumables & Fluids", "quantity": 1, "rate": pb["partsEstimate"], "amount": pb["partsEstimate"]},
        {"description": "Master Diagnostic & Mechanical Labour", "quantity": 1, "rate": pb["labourCharges"], "amount": pb["labourCharges"]},
    ]
    if pb.get("addonsTotal", 0) > 0:
        items.append({"description": "Selected Workshop Add-on Packages", "quantity": 1, "rate": pb["addonsTotal"], "amount": pb["addonsTotal"]})
    if pb.get("pickupDropFee", 0) > 0:
        items.append({"description": "Doorstep Valet Chauffeur & Flatbed Transit", "quantity": 1, "rate": pb["pickupDropFee"], "amount": pb["pickupDropFee"]})

    invoice = Invoice(
        id=new_id("inv"),
        invoice_number=_unique_number(db, f"INV-{booking.id.replace('TORQX-', '')}"),
        booking_id=booking.id,
        job_card_id=booking.job_card_id,
        job_card_number=booking.job_card_number,
        date=date.today().isoformat(),
        customer_name=booking.customer_name,
        customer_phone=booking.customer_phone,
        customer_email=booking.customer_email,
        customer_address=booking.customer_address,
        vehicle_details=f"{booking.vehicle_brand} {booking.vehicle_model} {booking.vehicle_variant} ({booking.fuel_type})",
        vehicle_reg=booking.vehicle_reg_number,
        items=items,
        subtotal=subtotal,
        discount=discount,
        coupon_code=pb.get("couponCode"),
        gst=gst_total, cgst=cgst, sgst=sgst,
        gstin=GSTIN, sac_code=SAC_CODE,
        total=total, paid_amount=0, remaining_amount=total,
        payment_status="pending",
    )
    db.add(invoice)
    return invoice


def create_from_job_card(db: Session, jc: JobCard) -> Invoice:
    existing = db.scalar(
        select(Invoice).where((Invoice.job_card_number == jc.job_card_number) | (Invoice.booking_id == jc.booking_id))
    )
    if existing:
        return existing

    items: list[dict] = []
    for p in jc.parts_required:
        pn = f" [{p['partNumber']}]" if p.get("partNumber") else ""
        items.append({"description": f"{p['name']}{pn}", "quantity": p["quantity"], "rate": p["unitPrice"], "amount": p["total"]})
    for lab in jc.labour:
        items.append({
            "description": f"{lab['description']} ({lab['hours']} hrs @ ₹{lab['ratePerHour']}/hr)",
            "quantity": lab["hours"], "rate": lab["ratePerHour"], "amount": lab["total"],
        })
    for w in jc.additional_work:
        if w["status"] == "approved":
            amount = w["partsCost"] + w["labourCost"]
            items.append({"description": f"Authorized Additional: {w['description']}", "quantity": 1, "rate": amount, "amount": amount})

    subtotal = sum(i["amount"] for i in items)
    cgst, sgst, gst = _tax(subtotal)
    total = subtotal + gst

    invoice = Invoice(
        id=new_id("inv"),
        invoice_number=_unique_number(db, f"INV-{jc.job_card_number.replace('TORQX-JC-', '')}"),
        booking_id=jc.booking_id,
        job_card_id=jc.id,
        job_card_number=jc.job_card_number,
        date=date.today().isoformat(),
        customer_name=jc.customer_name,
        customer_phone=jc.customer_phone,
        customer_email=jc.customer_email,
        customer_address=jc.customer_address,
        vehicle_details=f"{jc.vehicle_brand} {jc.vehicle_model} {jc.vehicle_variant}",
        vehicle_reg=jc.vehicle_reg_number,
        items=items, subtotal=subtotal, discount=0,
        gst=gst, cgst=cgst, sgst=sgst, gstin=GSTIN, sac_code=SAC_CODE,
        total=total, paid_amount=0, remaining_amount=total,
        payment_status="pending",
    )
    db.add(invoice)
    return invoice


def _remaining(invoice: Invoice) -> int:
    return invoice.remaining_amount if invoice.remaining_amount is not None else invoice.total - (invoice.paid_amount or 0)


def _sync_job_card(db: Session, invoice: Invoice) -> None:
    jc = db.scalar(select(JobCard).where(JobCard.booking_id == invoice.booking_id))
    if jc:
        jc.payment_status = "PAID" if invoice.payment_status == "paid" else "PARTIAL" if invoice.paid_amount else jc.payment_status


def _settle(db: Session, invoice: Invoice, payment: Payment, actor_role: str, actor_name: str) -> None:
    """Move money onto the invoice. Every successful payment (counter, verified UPI, Razorpay) goes through here."""
    new_paid = (invoice.paid_amount or 0) + payment.amount
    invoice.paid_amount = new_paid
    invoice.remaining_amount = max(0, invoice.total - new_paid)
    invoice.payment_method = payment.method
    invoice.transaction_id = payment.transaction_id
    invoice.paid_at = iso(utcnow())
    invoice.payment_status = "paid" if invoice.remaining_amount <= 0 else "partially_paid"
    payment.status = "success"
    _sync_job_card(db, invoice)
    log_action(
        db, actor_role, actor_name, "INVOICE_PAYMENT",
        f"Payment of ₹{inr(payment.amount)} via {payment.method} for Invoice {invoice.invoice_number}"
        f" (ref {payment.transaction_id}). Status: {invoice.payment_status.upper()}",
        entity="Invoice", entity_id=invoice.id,
    )
    notify_user(
        db, invoice.customer_email, "Payment Received",
        f"We have received your payment of ₹{inr(payment.amount)} via {payment.method} for Invoice #{invoice.invoice_number}.", "success",
    )


def pay_invoice(
    db: Session, invoice: Invoice, method: str, amount: int | None, transaction_id: str | None, payer_name: str,
    actor_role: str = "admin",
) -> Invoice:
    """Staff record a payment taken at the counter (cash, card machine, UPI to the shop's phone)."""
    # Lock the invoice row and re-read it: two simultaneous "Pay" requests (double click, retry)
    # are handled one after the other, so the second sees the first payment and can't charge twice.
    db.refresh(invoice, with_for_update=True)

    # Same transaction id sent again (client retry) -> already recorded, don't charge again.
    if transaction_id and db.scalar(
        select(Payment.id).where(Payment.invoice_id == invoice.id, Payment.transaction_id == transaction_id)
    ):
        return invoice

    remaining = _remaining(invoice)
    if remaining <= 0 or invoice.payment_status.lower() == "paid":
        raise ServiceError("Invoice is already fully paid", 409)

    payment = Payment(
        id=new_id("pay"), invoice_id=invoice.id, amount=min(amount, remaining) if amount else remaining, method=method,
        transaction_id=transaction_id or f"TXN-TORQX-{new_id('t').split('-')[1].upper()}", status="pending",
        gateway="counter", payer_name=payer_name, verified_by=payer_name, verified_at=utcnow(),
    )
    db.add(payment)
    _settle(db, invoice, payment, actor_role, payer_name)
    return invoice


# ------------------------------------------------------------------ UPI: customer claims, staff verify
def _utr_taken(db: Session, utr: str) -> bool:
    return bool(db.scalar(select(Payment.id).where(Payment.utr == utr, Payment.status.in_(("pending", "success")))))


def claim_upi(db: Session, invoice: Invoice, utr: str, amount: int | None, customer_name: str) -> Payment:
    db.refresh(invoice, with_for_update=True)
    remaining = _remaining(invoice)
    if remaining <= 0 or invoice.payment_status.lower() == "paid":
        raise ServiceError("Invoice is already fully paid", 409)
    if amount is not None and amount > remaining:
        raise ServiceError(f"The balance due is ₹{inr(remaining)}; the amount can't be more than that", 422)
    if db.scalar(select(Payment.id).where(Payment.invoice_id == invoice.id, Payment.gateway == "upi", Payment.status == "pending")):
        raise ServiceError("A UPI payment for this invoice is already waiting for the garage to confirm it", 409)
    if _utr_taken(db, utr):
        raise ServiceError("This UPI reference number has already been used", 409)

    payment = Payment(
        id=new_id("pay"), invoice_id=invoice.id, amount=amount or remaining, method="UPI", transaction_id=utr,
        status="pending", gateway="upi", utr=utr, payer_name=customer_name,
    )
    db.add(payment)
    log_action(db, "customer", customer_name, "UPI_CLAIM",
               f"UPI payment of ₹{inr(payment.amount)} claimed for Invoice {invoice.invoice_number} (UTR {utr}); waiting for verification.",
               entity="Invoice", entity_id=invoice.id)
    notify_admins(db, "UPI payment to verify",
                  f"{customer_name} says they paid ₹{inr(payment.amount)} by UPI for Invoice #{invoice.invoice_number} (UTR {utr}). "
                  "Check the bank statement, then verify or reject it.", "warning", "/admin", permission="invoices.manage")
    return payment


def _pending(db: Session, payment: Payment) -> Invoice:
    if payment.status != "pending":
        raise ServiceError(f"This payment is already {payment.status}", 409)
    invoice = db.get(Invoice, payment.invoice_id)
    db.refresh(invoice, with_for_update=True)
    return invoice


def verify_payment(db: Session, payment: Payment, staff_role: str, staff_name: str) -> Invoice:
    invoice = _pending(db, payment)
    if payment.amount > _remaining(invoice):
        raise ServiceError(f"The invoice balance is now ₹{inr(_remaining(invoice))} (paid some other way?). Reject this claim instead.", 409)
    payment.verified_by, payment.verified_at = staff_name, utcnow()
    _settle(db, invoice, payment, staff_role, staff_name)
    return invoice


def reject_payment(db: Session, payment: Payment, reason: str, staff_role: str, staff_name: str) -> Invoice:
    invoice = _pending(db, payment)
    payment.status, payment.note = "rejected", reason
    payment.verified_by, payment.verified_at = staff_name, utcnow()
    log_action(db, staff_role, staff_name, "UPI_REJECTED",
               f"UPI claim of ₹{inr(payment.amount)} (UTR {payment.utr}) for Invoice {invoice.invoice_number} rejected: {reason}",
               entity="Invoice", entity_id=invoice.id)
    notify_user(db, invoice.customer_email, "UPI payment not confirmed",
                f"We could not find your UPI payment of ₹{inr(payment.amount)} (UTR {payment.utr}) for Invoice #{invoice.invoice_number}. "
                f"Reason: {reason}. Please check the reference number or call the workshop.", "warning")
    return invoice


# ------------------------------------------------------------------ Razorpay
def start_gateway_payment(db: Session, invoice: Invoice, order_id: str, amount: int, payer_name: str) -> Payment:
    payment = Payment(id=new_id("pay"), invoice_id=invoice.id, amount=amount, method="Razorpay", transaction_id=order_id,
                      status="pending", gateway="razorpay", gateway_order_id=order_id, payer_name=payer_name)
    db.add(payment)
    return payment


def capture_gateway_payment(db: Session, payment: Payment, gateway_payment_id: str, via: str) -> Invoice:
    """Razorpay says the money arrived (checkout callback or webhook). Safe to call twice."""
    invoice = db.get(Invoice, payment.invoice_id)
    if payment.status == "success":
        return invoice
    db.refresh(invoice, with_for_update=True)
    payment.transaction_id = gateway_payment_id
    payment.verified_by, payment.verified_at = f"Razorpay ({via})", utcnow()
    if _remaining(invoice) <= 0:
        # Money was taken although the invoice got paid another way meanwhile: keep the record, flag a refund.
        payment.status, payment.note = "success", "Invoice was already paid: refund this payment from the Razorpay dashboard."
        notify_admins(db, "Razorpay payment needs a refund",
                      f"Invoice #{invoice.invoice_number} was already paid when Razorpay payment {gateway_payment_id} arrived.",
                      "warning", "/admin", permission="invoices.manage")
        return invoice
    payment.amount = min(payment.amount, _remaining(invoice))
    _settle(db, invoice, payment, "customer", payment.payer_name or invoice.customer_name)
    return invoice

    remaining = invoice.remaining_amount if invoice.remaining_amount is not None else invoice.total - (invoice.paid_amount or 0)
    if remaining <= 0 or invoice.payment_status.lower() == "paid":
        raise ServiceError("Invoice is already fully paid", 409)

    payment = min(amount, remaining) if amount else remaining
    new_paid = (invoice.paid_amount or 0) + payment
    new_remaining = max(0, invoice.total - new_paid)
    txn = transaction_id or f"TXN-TORQX-{new_id('t').split('-')[1].upper()}"

    invoice.paid_amount = new_paid
    invoice.remaining_amount = new_remaining
    invoice.payment_method = method
    invoice.transaction_id = txn
    invoice.paid_at = iso(utcnow())
    invoice.payment_status = "paid" if new_remaining <= 0 else "partially_paid"

    db.add(Payment(id=new_id("pay"), invoice_id=invoice.id, amount=payment, method=method, transaction_id=txn))
    log_action(
        db, "customer", payer_name, "INVOICE_PAYMENT",
        f"Payment of ₹{inr(payment)} received via {method} for Invoice {invoice.invoice_number}. Status: {invoice.payment_status.upper()}",
        entity="Invoice", entity_id=invoice.id,
    )
    notify_user(
        db, invoice.customer_email, "Payment Received",
        f"We have received your payment of ₹{inr(payment)} via {method} for Invoice #{invoice.invoice_number}.", "success",
    )
    return invoice
