"""Owner billing corrections: void a wrong bill (a fresh one is made at once), refunds, counter discounts.

- Void (invoices.void): the bill stays on record with status "void" (GST numbering), its confirmed payments go back
  to the booking as advances and attach to the fresh bill, made from the job card as it is now (or the booking).
- Refund (invoices.void): pays out `refund_due`. Money held above the bill (`extra_received`) goes first; the rest
  lowers `paid_amount` (e.g. the customer paid a part an insurer later covered).
- Discount (invoices.manage up to the owner's % limit, any amount with discounts.approve): only on a bill nobody has
  paid towards yet; it lowers the amount before GST. A paid bill is corrected by voiding it instead.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Booking, Invoice, JobCard, Payment, Refund, Setting, User, utcnow
from ..permissions import has_permission
from . import dues, invoices
from .common import ServiceError, inr, log_action, new_id, notify_user

DISCOUNT_RULES_KEY = "discount_rules"
DEFAULT_DISCOUNT_RULES = {"staffMaxPercent": 5}


def _log(db: Session, user: User, action: str, details: str, invoice: Invoice) -> None:
    log_action(db, user.role, user.name, action, details, user_id=user.id, entity="Invoice", entity_id=invoice.id)


# ------------------------------------------------------------------ void + fresh bill
def void_and_reissue(db: Session, invoice: Invoice, reason: str, owner: User) -> Invoice:
    from . import insurance  # local: insurance imports invoices

    db.refresh(invoice, with_for_update=True)
    invoices.ensure_not_void(invoice)
    if (invoice.waived_amount or 0) > 0:
        raise ServiceError("This bill has a waiver. Undo it in Dues first, then void the bill.", 409)
    payments = list(db.scalars(select(Payment).where(Payment.invoice_id == invoice.id)))
    if any(p.status == "pending" for p in payments):
        raise ServiceError("A payment on this bill is waiting to be confirmed. Verify or reject it first.", 409)
    if any(p.gateway == "insurer" and p.status == "success" for p in payments):
        raise ServiceError("The insurer has already paid on this bill, so it can't be voided.", 409)
    if db.scalar(select(Refund.id).where(Refund.invoice_id == invoice.id)):
        raise ServiceError("Refunds were recorded on this bill, so it can't be voided.", 409)
    claim = insurance.for_booking(db, invoice.booking_id)
    if claim is not None and claim.status in insurance.CLOSED:
        raise ServiceError("The insurance claim on this bill is already closed, so it can't be voided.", 409)

    # Confirmed money goes back to the booking; the fresh bill picks it up (invoices.apply_prebill).
    for p in payments:
        if p.status == "success":
            p.invoice_id = None
            p.booking_id = p.booking_id or invoice.booking_id
    carried = invoice.extra_received or 0
    dues.cancel_pending(db, invoice)
    invoice.payment_status = invoices.VOID
    invoice.paid_amount = invoice.remaining_amount = invoice.insurer_share = 0
    invoice.extra_received = invoice.refund_due = 0
    invoice.voided_at, invoice.voided_by, invoice.void_reason = utcnow(), owner.name, reason.strip()
    db.flush()

    jc = db.scalar(select(JobCard).where(JobCard.booking_id == invoice.booking_id))
    if jc is not None and (jc.parts_required or jc.labour):
        fresh = invoices.create_from_job_card(db, jc, quiet=True)
    else:
        booking = db.get(Booking, invoice.booking_id)
        if booking is None:
            raise ServiceError("The booking for this bill no longer exists", 409)
        fresh = invoices.create_from_booking(db, booking, quiet=True)
    if carried:
        fresh.extra_received = (fresh.extra_received or 0) + carried
        invoices.refresh_status(db, fresh)
    if jc is not None:
        jc.invoice_id = fresh.id
    invoice.replaced_by = fresh.id

    _log(db, owner, "VOID_INVOICE",
         f"Voided Invoice {invoice.invoice_number} (₹{inr(invoice.total)}): {reason.strip()}. New bill {fresh.invoice_number} "
         f"(₹{inr(fresh.total)}, ₹{inr(fresh.paid_amount or 0)} already paid).", invoice)
    notify_user(db, invoice.customer_email, "Your bill was corrected",
                f"Invoice #{invoice.invoice_number} was replaced by #{fresh.invoice_number} (₹{inr(fresh.total)}). "
                "Any payment you made counts towards the new bill.", "info")
    db.flush()
    return fresh


# ------------------------------------------------------------------ refunds
def record_refund(db: Session, invoice: Invoice, amount: int, method: str, reference: str | None, note: str | None,
                  owner: User) -> Refund:
    from . import insurance  # local: insurance imports invoices

    db.refresh(invoice, with_for_update=True)
    invoices.ensure_not_void(invoice)
    due = invoices.refund_due(invoice)
    if due <= 0:
        raise ServiceError("Nothing is due back to the customer on this bill.", 400)
    if amount > due:
        raise ServiceError(f"Only ₹{inr(due)} is due back on this bill.", 400)
    from_extra = min(amount, invoice.extra_received or 0)
    invoice.extra_received = (invoice.extra_received or 0) - from_extra
    invoice.paid_amount = (invoice.paid_amount or 0) - (amount - from_extra)
    refund = Refund(id=new_id("ref"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=amount, method=method,
                    reference=(reference or "").strip() or None, note=(note or "").strip() or None, recorded_by=owner.name)
    db.add(refund)
    invoices.refresh_status(db, invoice)
    claim = insurance.for_booking(db, invoice.booking_id)
    if claim is not None and claim.customer_refund_due:
        claim.customer_refund_due = max(0, invoice.refund_due - (invoice.extra_received or 0))
    _log(db, owner, "REFUND", f"Refunded ₹{inr(amount)} by {method} on Invoice {invoice.invoice_number}"
         + (f" ({refund.note})" if refund.note else ""), invoice)
    notify_user(db, invoice.customer_email, "Refund sent",
                f"We have returned ₹{inr(amount)} to you by {method} for Invoice #{invoice.invoice_number}.", "success")
    db.flush()
    return refund


def refunds_for(db: Session, invoice: Invoice) -> list[Refund]:
    return list(db.scalars(select(Refund).where(Refund.invoice_id == invoice.id).order_by(Refund.created_at)))


# ------------------------------------------------------------------ discounts
def discount_rules(db: Session) -> dict:
    row = db.get(Setting, DISCOUNT_RULES_KEY)
    return {**DEFAULT_DISCOUNT_RULES, **((row.value or {}) if row else {})}


def save_discount_rules(db: Session, percent: int, owner: User) -> dict:
    value = {"staffMaxPercent": percent}
    row = db.get(Setting, DISCOUNT_RULES_KEY)
    old = discount_rules(db)["staffMaxPercent"]
    if row is None:
        db.add(Setting(key=DISCOUNT_RULES_KEY, value=value))
    else:
        row.value = value
    log_action(db, owner.role, owner.name, "UPDATE_DISCOUNT_RULES", f"Staff discount limit {old}% -> {percent}%",
               user_id=owner.id, entity="Setting", entity_id=DISCOUNT_RULES_KEY)
    return value


def set_discount(db: Session, invoice: Invoice, amount: int, reason: str, user: User) -> Invoice:
    db.refresh(invoice, with_for_update=True)
    invoices.ensure_not_void(invoice)
    paid_any = (invoice.paid_amount or 0) or (invoice.waived_amount or 0) or (invoice.extra_received or 0)
    pending = db.scalar(select(Payment.id).where(Payment.invoice_id == invoice.id, Payment.status == "pending"))
    if paid_any or pending or (invoice.insurer_share or 0):
        raise ServiceError("A discount can only go on a bill nobody has paid towards yet. "
                           "To correct a paid bill, ask the owner to void it.", 409)
    coupon = (invoice.discount or 0) - (invoice.extra_discount or 0)
    base = max(0, (invoice.subtotal or 0) - coupon)
    if amount > base:
        raise ServiceError(f"The discount can't be more than the bill before GST (₹{inr(base)}).", 400)
    limit = discount_rules(db)["staffMaxPercent"]
    allowed = base * limit // 100
    if amount > allowed and not has_permission(user, "discounts.approve"):
        raise ServiceError(f"You can give up to {limit}% (₹{inr(allowed)}) on this bill. A bigger discount needs the owner.", 403)

    old = invoice.extra_discount or 0
    taxable = base - amount
    cgst, sgst, gst = invoices._tax(taxable)
    invoice.extra_discount, invoice.discount = amount, coupon + amount
    invoice.cgst, invoice.sgst, invoice.gst, invoice.total = cgst, sgst, gst, taxable + gst
    invoice.discount_reason = reason.strip() if amount else None
    invoices.refresh_status(db, invoice)
    _log(db, user, "INVOICE_DISCOUNT",
         f"Invoice {invoice.invoice_number}: counter discount ₹{inr(old)} -> ₹{inr(amount)} ({reason.strip()}). New total ₹{inr(invoice.total)}",
         invoice)
    db.flush()
    return invoice
