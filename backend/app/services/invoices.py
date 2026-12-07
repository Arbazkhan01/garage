"""Invoice generation and payments (port of frontend/src/services/invoiceService.ts)."""
from datetime import date

from datetime import timedelta

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..config import SAC_CODE
from ..models import Booking, Invoice, JobCard, Payment, Quotation, utcnow
from ..utils import iso
from . import bill_settings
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


VOID = "void"


def find_for_booking(db: Session, booking_id: str) -> Invoice | None:
    """The booking's live bill (a voided bill stays on record but is never the current one)."""
    return db.scalar(select(Invoice).where(Invoice.booking_id == booking_id, Invoice.payment_status != VOID))


def ensure_not_void(invoice: Invoice) -> None:
    if invoice.payment_status == VOID:
        raise ServiceError(f"Invoice #{invoice.invoice_number} was voided. Use the new bill instead.", 409)


def create_from_booking(db: Session, booking: Booking, quiet: bool = False) -> Invoice:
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
        gstin=bill_settings.gstin(db) or None, sac_code=SAC_CODE,
        total=total, paid_amount=0, remaining_amount=total,
        payment_status="pending",
    )
    db.add(invoice)
    from . import insurance  # local: insurance imports this module
    insurance.apply_to_invoice(db, invoice)  # a cashless claim made before the bill
    apply_prebill(db, invoice, quiet)
    return invoice


def create_from_job_card(db: Session, jc: JobCard, quiet: bool = False) -> Invoice:
    existing = db.scalar(
        select(Invoice).where((Invoice.job_card_number == jc.job_card_number) | (Invoice.booking_id == jc.booking_id),
                              Invoice.payment_status != VOID)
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
        gst=gst, cgst=cgst, sgst=sgst, gstin=bill_settings.gstin(db) or None, sac_code=SAC_CODE,
        total=total, paid_amount=0, remaining_amount=total,
        payment_status="pending",
    )
    db.add(invoice)
    from . import insurance  # local: insurance imports this module
    insurance.apply_to_invoice(db, invoice)  # a cashless claim made before the bill
    apply_prebill(db, invoice, quiet)
    return invoice


def _remaining(invoice: Invoice) -> int:
    """What the customer still owes: total minus a cashless insurer's share, money received and what was waived."""
    return max(0, (invoice.total or 0) - (invoice.insurer_share or 0) - (invoice.paid_amount or 0) - (invoice.waived_amount or 0))


remaining = _remaining  # public name for the routers


CLOSED = ("paid", "settled")  # nothing more to collect (settled = closed with a waiver)


def is_closed(invoice: Invoice) -> bool:
    return (invoice.payment_status or "").lower() in CLOSED


def _sync_job_card(db: Session, invoice: Invoice) -> None:
    jc = db.scalar(select(JobCard).where(JobCard.booking_id == invoice.booking_id))
    if jc:
        jc.payment_status = "PAID" if is_closed(invoice) else "PARTIAL" if invoice.paid_amount else jc.payment_status


def refund_due(invoice: Invoice) -> int:
    """What the garage owes the customer: money held above the bill plus anything paid above their part."""
    customer_part = max(0, (invoice.total or 0) - (invoice.insurer_share or 0) - (invoice.waived_amount or 0))
    return (invoice.extra_received or 0) + max(0, (invoice.paid_amount or 0) - customer_part)


def refresh_status(db: Session, invoice: Invoice) -> None:
    """Recompute the stored balance and status after money or a waiver changed (the only place that sets them)."""
    if invoice.payment_status == VOID:
        return
    invoice.refund_due = refund_due(invoice)
    invoice.remaining_amount = _remaining(invoice)
    if invoice.remaining_amount <= 0:
        invoice.payment_status = "settled" if (invoice.waived_amount or 0) > 0 else "paid"
    elif (invoice.paid_amount or 0) > 0 or (invoice.waived_amount or 0) > 0:
        invoice.payment_status = "partially_paid"
    else:
        invoice.payment_status = "pending"
    _sync_job_card(db, invoice)


STALE_CHECKOUT = timedelta(minutes=30)  # a Razorpay order still pending after this was abandoned


def driver_held(db: Session, invoice: Invoice) -> int:
    """Money for this bill in a driver's hand, not confirmed yet. Counts as covered at handover (dues.uncovered)."""
    return db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0))
        .where(Payment.invoice_id == invoice.id, Payment.gateway == "driver", Payment.status == "pending")
    ) or 0


def pending_money(db: Session, invoice: Invoice) -> int:
    """Money on its way and not confirmed: driver collections, UPI claims, Razorpay checkouts still open (used to cap
    waivers). A checkout older than STALE_CHECKOUT was abandoned and doesn't count."""
    fresh = utcnow() - STALE_CHECKOUT
    rows = db.execute(select(Payment.amount, Payment.gateway, Payment.created_at)
                      .where(Payment.invoice_id == invoice.id, Payment.status == "pending"))
    return sum(a for a, gateway, created in rows if gateway != "razorpay" or (created and created >= fresh))


def _settle(db: Session, invoice: Invoice, payment: Payment, actor_role: str, actor_name: str, quiet: bool = False) -> None:
    """Move money onto the invoice. Every successful payment (counter, verified UPI, Razorpay) goes through here."""
    invoice.paid_amount = (invoice.paid_amount or 0) + payment.amount
    invoice.payment_method = payment.method
    invoice.transaction_id = payment.transaction_id
    invoice.paid_at = iso(utcnow())
    refresh_status(db, invoice)
    payment.status = "success"
    # Paid some other way while a credit request waits: the owner no longer needs to decide it.
    from . import dues  # local import: dues imports this module
    if dues.uncovered(db, invoice) <= 0:
        dues.cancel_pending(db, invoice)
    log_action(
        db, actor_role, actor_name, "INVOICE_PAYMENT",
        f"Payment of ₹{inr(payment.amount)} via {payment.method} for Invoice {invoice.invoice_number}"
        f" (ref {payment.transaction_id}). Status: {invoice.payment_status.upper()}",
        entity="Invoice", entity_id=invoice.id,
    )
    if quiet:  # money already acknowledged earlier, only moved to a fresh bill
        return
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
    ensure_not_void(invoice)

    # Same transaction id sent again (client retry) -> already recorded, don't charge again.
    if transaction_id and db.scalar(
        select(Payment.id).where(Payment.invoice_id == invoice.id, Payment.transaction_id == transaction_id)
    ):
        return invoice

    remaining = _remaining(invoice)
    if remaining <= 0 or is_closed(invoice):
        raise ServiceError("Invoice is already fully paid", 409)

    payment = Payment(
        id=new_id("pay"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=min(amount, remaining) if amount else remaining, method=method,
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
    ensure_not_void(invoice)
    remaining = _remaining(invoice)
    if remaining <= 0 or is_closed(invoice):
        raise ServiceError("Invoice is already fully paid", 409)
    if amount is not None and amount > remaining:
        raise ServiceError(f"The balance due is ₹{inr(remaining)}; the amount can't be more than that", 422)
    if db.scalar(select(Payment.id).where(Payment.invoice_id == invoice.id, Payment.gateway == "upi", Payment.status == "pending")):
        raise ServiceError("A UPI payment for this invoice is already waiting for the garage to confirm it", 409)
    if _utr_taken(db, utr):
        raise ServiceError("This UPI reference number has already been used", 409)

    payment = Payment(
        id=new_id("pay"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=amount or remaining, method="UPI", transaction_id=utr,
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


# ------------------------------------------------------------------ driver collects at the drop, staff verify
# Marks a payment taken before its bill existed (kept while pending, so it isn't mistaken for the drop collection).
PREBILL_NOTE = "Advance taken before the bill"


def pending_driver_collection(db: Session, invoice_id: str) -> Payment | None:
    """The driver's drop-leg collection waiting for the office (an unconfirmed pickup advance doesn't count)."""
    return db.scalar(select(Payment).where(
        Payment.invoice_id == invoice_id, Payment.gateway == "driver", Payment.status == "pending",
        or_(Payment.note.is_(None), Payment.note != PREBILL_NOTE),
    ))


def driver_collection(db: Session, invoice: Invoice, method: str, amount: int, reference: str | None, driver_name: str,
                      transaction_id: str | None = None) -> Payment:
    """The driver took cash/UPI from the customer. Like a UPI claim, the invoice changes only when staff verify it."""
    db.refresh(invoice, with_for_update=True)
    remaining = _remaining(invoice)
    if remaining <= 0 or is_closed(invoice):
        raise ServiceError("This invoice is already fully paid; don't collect anything", 409)
    if amount > remaining:
        raise ServiceError(f"The balance due is ₹{inr(remaining)}; the amount can't be more than that", 422)
    if pending_driver_collection(db, invoice.id):
        raise ServiceError("A collection for this invoice is already waiting for the office to confirm it", 409)
    utr = reference if method == "UPI" and reference else None
    if utr and _utr_taken(db, utr):
        raise ServiceError("This UPI reference number has already been used", 409)

    payment = Payment(
        id=new_id("pay"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=amount, method=method,
        transaction_id=transaction_id or reference or f"DRV-{new_id('t').split('-')[1].upper()}",
        status="pending", gateway="driver", utr=utr, payer_name=driver_name,
    )
    db.add(payment)
    notify_admins(db, "Driver collected a payment",
                  f"{driver_name} collected ₹{inr(amount)} by {method} for Invoice #{invoice.invoice_number} "
                  f"({invoice.customer_name}). Confirm it once the money reaches the garage.",
                  "warning", "/admin", permission="invoices.manage")
    return payment


# ------------------------------------------------------------------ one amount over old bills + this bill
def already_recorded(db: Session, invoice_ids: list[str], txn: str | None) -> bool:
    """A payment with this client key (or its per-bill "-n" form) exists on these bills: the request is a retry."""
    return bool(txn) and db.scalar(select(Payment.id).where(
        Payment.invoice_id.in_(invoice_ids), or_(Payment.transaction_id == txn, Payment.transaction_id.like(f"{txn}-%")))) is not None


def allocate(db: Session, invoice: Invoice, past: list[Invoice], method: str, amount: int, txn: str | None,
             actor_name: str, actor_role: str = "staff", *, gateway: str, reference: str | None = None) -> list[Payment]:
    """Money handed over for this car pays the customer's old bills first (oldest first), then this bill.

    gateway "counter": settled at once (pay_invoice per bill). gateway "driver": one pending row per bill; `reference`
    is the bank UPI reference, kept unchanged on the first row. `txn` is the client's idempotency key: a retry with
    the same key on these bills records nothing new. Money beyond what is owed is refused.
    """
    bills = list(past) + [invoice]
    ids = [b.id for b in bills]
    if already_recorded(db, ids, txn):
        return []  # same handover sent again
    if gateway == "driver" and any(pending_driver_collection(db, i) for i in ids):
        raise ServiceError("A collection for this customer is already waiting for the office to confirm it", 409)
    left = amount
    made: list[Payment] = []
    for n, bill in enumerate(bills, 1):
        if left <= 0:
            break
        db.refresh(bill, with_for_update=True)
        take = min(left, _remaining(bill) - driver_held(db, bill))
        if take <= 0:
            continue
        ref = f"{txn}-{n}" if txn and len(bills) > 1 else txn
        if gateway == "counter":
            pay_invoice(db, bill, method, take, ref, actor_name, actor_role=actor_role)
        else:
            first = not made
            payment = driver_collection(db, bill, method, take, reference if first else None, actor_name, transaction_id=ref)
            if not first and reference:
                payment.note = f"Part of the same {method} payment (ref {reference})"
            made.append(payment)
            db.flush()
        left -= take
    if left > 0:
        raise ServiceError(f"₹{inr(left)} is more than what is owed. Record only what the customer owes.", 422)
    return made


# ------------------------------------------------------------------ money before the bill (advance)
def prebill_payments(db: Session, booking_id: str) -> list[Payment]:
    """Payments taken for a booking before its invoice existed (pending or confirmed), oldest first."""
    return list(db.scalars(
        select(Payment).where(Payment.booking_id == booking_id, Payment.invoice_id.is_(None), Payment.status.in_(("pending", "success")))
        .order_by(Payment.created_at, Payment.id)
    ))


def record_prebill(
    db: Session, booking: Booking, method: str, amount: int, transaction_id: str | None, actor_name: str, *, gateway: str,
) -> Payment:
    """Money taken before the bill: at the counter (confirmed at once) or by a driver at pickup (pending until staff confirm)."""
    if find_for_booking(db, booking.id):
        raise ServiceError("This booking already has an invoice: record the payment on the invoice instead", 409)
    estimate = (booking.price_breakdown or {}).get("grandTotal") or 0
    quote = db.scalar(select(Quotation.total).where(Quotation.booking_id == booking.id, Quotation.status == "approved")) or 0
    cap = max(estimate, quote)  # an approved quotation can be far above the estimate (Part 3 advance)
    if cap and amount > cap:
        raise ServiceError(f"The estimate (or approved quotation) is ₹{inr(cap)}; an advance can't be more than that", 422)
    counter = gateway == "counter"
    if counter and transaction_id:
        # Same advance sent again (double click, retry): already recorded.
        same = db.scalar(select(Payment).where(Payment.booking_id == booking.id, Payment.transaction_id == transaction_id))
        if same:
            return same
    if not counter and db.scalar(select(Payment.id).where(
            Payment.booking_id == booking.id, Payment.invoice_id.is_(None), Payment.gateway == "driver", Payment.status == "pending")):
        raise ServiceError("An advance for this booking is already waiting for the office to confirm it", 409)
    utr = transaction_id if gateway == "driver" and method == "UPI" and transaction_id else None
    if utr and _utr_taken(db, utr):
        raise ServiceError("This UPI reference number has already been used", 409)

    payment = Payment(
        id=new_id("pay"), invoice_id=None, booking_id=booking.id, amount=amount, method=method, note=PREBILL_NOTE,
        transaction_id=transaction_id or f"ADV-{new_id('t').split('-')[1].upper()}",
        status="success" if counter else "pending", gateway=gateway, utr=utr, payer_name=actor_name,
        verified_by=actor_name if counter else None, verified_at=utcnow() if counter else None,
    )
    db.add(payment)
    if counter:
        log_action(db, "staff", actor_name, "ADVANCE_RECEIVED",
                   f"Advance of ₹{inr(amount)} by {method} for booking {booking.id} (before the bill).",
                   entity="Booking", entity_id=booking.id)
    else:
        notify_admins(db, "Driver collected an advance",
                      f"{actor_name} collected ₹{inr(amount)} by {method} at pickup for booking {booking.id} "
                      f"({booking.customer_name}). Confirm it once the money reaches the garage.",
                      "warning", "/admin", permission="invoices.manage")
    return payment


def apply_prebill(db: Session, invoice: Invoice, quiet: bool = False) -> None:
    """Attach the booking's advances to its new invoice. Confirmed ones count at once; pending ones when verified."""
    for payment in prebill_payments(db, invoice.booking_id):
        payment.invoice_id = invoice.id
        if payment.status != "success":
            continue
        _settle_capped(db, invoice, payment, "staff", payment.verified_by or payment.payer_name or "staff", quiet)


def _settle_capped(db: Session, invoice: Invoice, payment: Payment, actor_role: str, actor_name: str, quiet: bool = False) -> None:
    """Settle an advance; any part more than the bill still needs is flagged for a refund instead of refused."""
    remaining = _remaining(invoice)
    received = payment.amount
    if received > remaining:
        invoice.extra_received = (invoice.extra_received or 0) + received - remaining
        payment.note = f"Received ₹{inr(received)}; ₹{inr(received - remaining)} more than the bill: refund it to the customer."
        notify_admins(db, "Advance more than the bill",
                      f"Invoice #{invoice.invoice_number}: ₹{inr(received - remaining)} received in advance is more than the bill. Refund it.",
                      "warning", "/admin", permission="invoices.manage")
        payment.amount = remaining
    if payment.amount > 0:
        _settle(db, invoice, payment, actor_role, actor_name, quiet)
    else:
        payment.status = "success"
        refresh_status(db, invoice)


def _pending(db: Session, payment: Payment) -> Invoice | None:
    """The invoice of a pending payment, locked; None for an advance whose bill isn't made yet."""
    if payment.status != "pending":
        raise ServiceError(f"This payment is already {payment.status}", 409)
    if payment.invoice_id is None:
        return None
    invoice = db.get(Invoice, payment.invoice_id)
    db.refresh(invoice, with_for_update=True)
    return invoice


def verify_payment(db: Session, payment: Payment, staff_role: str, staff_name: str) -> Invoice | None:
    invoice = _pending(db, payment)
    if invoice is None:
        # Advance confirmed before the bill exists: it is applied when the invoice is made.
        payment.status, payment.verified_by, payment.verified_at = "success", staff_name, utcnow()
        log_action(db, staff_role, staff_name, "ADVANCE_RECEIVED",
                   f"Advance of ₹{inr(payment.amount)} by {payment.method} for booking {payment.booking_id} confirmed (collected by {payment.payer_name}).",
                   entity="Booking", entity_id=payment.booking_id)
        return None
    if payment.note == PREBILL_NOTE:
        # Cash really taken at pickup: confirm it; any excess over the balance is flagged for a refund.
        payment.verified_by, payment.verified_at = staff_name, utcnow()
        _settle_capped(db, invoice, payment, staff_role, staff_name)
        return invoice
    if payment.amount > _remaining(invoice):
        raise ServiceError(f"The invoice balance is now ₹{inr(_remaining(invoice))} (paid some other way?). Reject this claim instead.", 409)
    payment.verified_by, payment.verified_at = staff_name, utcnow()
    _settle(db, invoice, payment, staff_role, staff_name)
    return invoice


def reject_payment(db: Session, payment: Payment, reason: str, staff_role: str, staff_name: str) -> Invoice | None:
    invoice = _pending(db, payment)
    payment.status, payment.note = "rejected", reason
    payment.verified_by, payment.verified_at = staff_name, utcnow()
    if payment.gateway == "driver":
        # A matter between the office and its driver: the customer already paid at the door, so don't message them.
        what = f"Invoice {invoice.invoice_number}" if invoice else f"booking {payment.booking_id} (advance)"
        log_action(db, staff_role, staff_name, "DRIVER_COLLECTION_REJECTED",
                   f"{payment.method} collection of ₹{inr(payment.amount)} by driver {payment.payer_name} for {what} rejected: {reason}",
                   entity="Invoice" if invoice else "Booking", entity_id=invoice.id if invoice else payment.booking_id)
        return invoice
    log_action(db, staff_role, staff_name, "UPI_REJECTED",
               f"UPI claim of ₹{inr(payment.amount)} (UTR {payment.utr}) for Invoice {invoice.invoice_number} rejected: {reason}",
               entity="Invoice", entity_id=invoice.id)
    notify_user(db, invoice.customer_email, "UPI payment not confirmed",
                f"We could not find your UPI payment of ₹{inr(payment.amount)} (UTR {payment.utr}) for Invoice #{invoice.invoice_number}. "
                f"Reason: {reason}. Please check the reference number or call the workshop.", "warning")
    return invoice


# ------------------------------------------------------------------ Razorpay
def start_gateway_payment(db: Session, invoice: Invoice, order_id: str, amount: int, payer_name: str) -> Payment:
    payment = Payment(id=new_id("pay"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=amount, method="Razorpay", transaction_id=order_id,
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
    if remaining <= 0 or is_closed(invoice):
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

    db.add(Payment(id=new_id("pay"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=payment, method=method, transaction_id=txn))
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
