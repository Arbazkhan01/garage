"""Invoice generation and payments (port of frontend/src/services/invoiceService.ts)."""
from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import GSTIN, SAC_CODE
from ..models import Booking, Invoice, JobCard, Payment, utcnow
from ..utils import iso
from .common import ServiceError, inr, js_round, log_action, new_id, notify_user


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


def pay_invoice(
    db: Session, invoice: Invoice, method: str, amount: int | None, transaction_id: str | None, payer_name: str
) -> Invoice:
    # Lock the invoice row and re-read it: two simultaneous "Pay" requests (double click, retry)
    # are handled one after the other, so the second sees the first payment and can't charge twice.
    db.refresh(invoice, with_for_update=True)

    # Same transaction id sent again (client retry) -> already recorded, don't charge again.
    if transaction_id and db.scalar(
        select(Payment.id).where(Payment.invoice_id == invoice.id, Payment.transaction_id == transaction_id)
    ):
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
