"""Part 4: insurance claims (see docs/superpowers/specs/2026-12-04-advance-rules-insurance-design.md).

Cashless: the insurer's approved amount becomes `invoice.insurer_share`; the customer owes only the rest
(`invoices._remaining`), so the handover gate, Dues, reminders and old dues never count the insurer's money. What the
insurer still has to pay is a receivable, settled with insurer payments (gateway "insurer", never in paid_amount).
Reimbursement: details only; the customer pays the whole bill.
"""
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Booking, InsuranceClaim, Invoice, InvoiceWaiver, Payment, User, utcnow
from ..utils import serialize
from . import dues, invoices
from .common import ServiceError, inr, log_action, new_id, notify_admins

OPEN = ("open", "approved")
CLOSED = ("settled", "closed_short")


def for_booking(db: Session, booking_id: str) -> InsuranceClaim | None:
    return db.scalar(select(InsuranceClaim).where(InsuranceClaim.booking_id == booking_id))


def receivable(db: Session, claim: InsuranceClaim) -> int:
    inv = db.get(Invoice, claim.invoice_id) if claim.invoice_id else None
    share = (inv.insurer_share or 0) if inv else (claim.approved_amount or 0 if claim.mode == "cashless" else 0)
    return max(0, share - (claim.insurer_paid or 0))


def to_dict(db: Session, claim: InsuranceClaim | None, *, for_customer: bool = False) -> dict | None:
    if claim is None:
        return None
    data = serialize(claim)
    data["receivable"] = receivable(db, claim)
    data["customerRefundDue"] = claim.customer_refund_due or 0
    if for_customer:
        data.pop("notes", None)
    return data


def apply_to_invoice(db: Session, invoice: Invoice, actor: User | None = None) -> None:
    """Set the bill's insurer share from the booking's claim (cashless only) and deal with what that changes."""
    claim = for_booking(db, invoice.booking_id)
    if claim is not None and claim.invoice_id != invoice.id:
        claim.invoice_id = invoice.id
    if claim is not None and claim.status in CLOSED:
        return  # settled or closed short: the share is final (close_short already set it)
    old = invoice.insurer_share or 0
    new = min(claim.approved_amount or 0, invoice.total or 0) if claim is not None and claim.mode == "cashless" else 0
    if new == old:
        return
    invoice.insurer_share = new
    customer_part = max(0, (invoice.total or 0) - new - (invoice.waived_amount or 0))
    overpaid = max(0, (invoice.paid_amount or 0) - customer_part)
    if claim is not None:
        claim.customer_refund_due = overpaid
    if overpaid:
        notify_admins(db, "Refund to the customer",
                      f"Invoice #{invoice.invoice_number} ({invoice.customer_name}): the customer paid ₹{inr(overpaid)} that the insurer "
                      "now covers. Refund it to the customer once the insurer pays.", "warning", "/admin", permission="invoices.manage")
    invoices.refresh_status(db, invoice)
    db.flush()
    if new < old and actor is not None:
        dues.auto_credit(db, invoice, "insurer_short", "Insurer's share lowered after the car was delivered", actor,
                         "Money owed after the insurer's share changed")
    if dues.uncovered(db, invoice) <= 0:
        dues.cancel_pending(db, invoice)


def upsert(db: Session, booking: Booking, data: dict, actor: User) -> InsuranceClaim:
    claim = for_booking(db, booking.id)
    amount = data.get("approved_amount")
    if claim is not None:
        mode_changes = "mode" in data and data["mode"] != claim.mode
        amount_changes = "approved_amount" in data and amount != claim.approved_amount
        if claim.status in CLOSED and (mode_changes or amount_changes):
            raise ServiceError("This claim is closed; its type and amount can't change any more", 409)
        if claim.insurer_paid and (mode_changes or ("approved_amount" in data and amount is None)):
            raise ServiceError(f"The insurer already paid ₹{inr(claim.insurer_paid)} on this claim; keep it cashless with an amount", 409)
        if amount is not None and amount < (claim.insurer_paid or 0):
            raise ServiceError(f"The insurer already paid ₹{inr(claim.insurer_paid)}; the approved amount can't be less", 422)
    if claim is None:
        claim = InsuranceClaim(id=new_id("clm"), booking_id=booking.id, created_by_name=actor.name, status="open")
        db.add(claim)
    for key in ("mode", "insurer_name", "policy_number", "claim_number", "surveyor_name", "approved_amount", "notes"):
        if key in data:
            setattr(claim, key, data[key])
    if claim.mode != "cashless":
        claim.approved_amount = None
    if claim.status in OPEN:
        claim.status = "approved" if claim.approved_amount is not None else "open"
    db.flush()
    inv = invoices.find_for_booking(db, booking.id)
    if inv is not None:
        apply_to_invoice(db, inv, actor)
    log_action(db, actor.role, actor.name, "INSURANCE_CLAIM",
               f"{claim.mode.title()} claim {claim.claim_number or ''} with {claim.insurer_name} for booking {booking.id}"
               + (f": insurer pays ₹{inr(claim.approved_amount)}" if claim.approved_amount is not None else ""),
               user_id=actor.id, entity="Booking", entity_id=booking.id)
    return claim


def delete(db: Session, booking: Booking, actor: User) -> None:
    claim = for_booking(db, booking.id)
    if claim is None:
        raise ServiceError("This booking has no insurance claim", 404)
    if claim.insurer_paid:
        raise ServiceError("The insurer already paid on this claim; close it short instead", 409)
    db.delete(claim)
    db.flush()
    inv = invoices.find_for_booking(db, booking.id)
    if inv is not None:
        apply_to_invoice(db, inv, actor)


def _invoice(db: Session, claim: InsuranceClaim) -> Invoice:
    inv = invoices.find_for_booking(db, claim.booking_id)
    if inv is None:
        raise ServiceError("Make the invoice first", 409)
    db.refresh(inv, with_for_update=True)
    return inv


def record_payment(db: Session, claim: InsuranceClaim, amount: int, reference: str | None, request_id: str | None, staff: User) -> Payment:
    """Money received from the insurer. Never part of the customer's paid amount."""
    inv = _invoice(db, claim)
    db.refresh(claim, with_for_update=True)  # after the invoice lock: a parallel request sees the first one's payment
    if request_id:
        same = db.scalar(select(Payment).where(Payment.invoice_id == inv.id, Payment.gateway == "insurer", Payment.transaction_id == request_id))
        if same is not None:
            return same  # the same payment sent again
    left = receivable(db, claim)
    if amount > left:
        raise ServiceError(f"The insurer owes ₹{inr(left)}; record no more than that", 422)
    payment = Payment(
        id=new_id("pay"), invoice_id=inv.id, booking_id=inv.booking_id, amount=amount, method="Insurance",
        transaction_id=request_id or reference or f"INS-{new_id('t').split('-')[1].upper()}", status="success",
        gateway="insurer", payer_name=claim.insurer_name, verified_by=staff.name, verified_at=utcnow(),
        note=f"Insurer reference {reference}" if reference else None,
    )
    db.add(payment)
    claim.insurer_paid = (claim.insurer_paid or 0) + amount
    if receivable(db, claim) <= 0:
        claim.status = "settled"
    log_action(db, staff.role, staff.name, "INSURER_PAYMENT",
               f"₹{inr(amount)} received from {claim.insurer_name} for Invoice {inv.invoice_number} (claim {claim.claim_number})",
               user_id=staff.id, entity="Invoice", entity_id=inv.id)
    db.flush()
    return payment


def close_short(db: Session, claim: InsuranceClaim, action: str, reason: str, owner: User) -> InsuranceClaim:
    """The insurer paid less than its share and won't pay more: the customer pays the gap, or the owner waives it."""
    inv = _invoice(db, claim)
    db.refresh(claim, with_for_update=True)
    if claim.status in CLOSED:
        raise ServiceError(f"This claim is already {claim.status.replace('_', ' ')}", 409)
    short = (inv.insurer_share or 0) - (claim.insurer_paid or 0)
    if short <= 0:
        raise ServiceError("The insurer has paid its whole share; nothing to close", 409)
    inv.insurer_share = claim.insurer_paid or 0
    if action == "waive":
        inv.waived_amount = (inv.waived_amount or 0) + short
        db.add(InvoiceWaiver(id=new_id("wav"), invoice_id=inv.id, booking_id=inv.booking_id, amount=short, reason=reason.strip(),
                             source="insurer_short", created_by_id=owner.id, created_by_name=owner.name))
    invoices.refresh_status(db, inv)
    claim.status = "closed_short"
    db.flush()
    if action == "customer_pays":
        dues.auto_credit(db, inv, "insurer_short", f"Insurer paid ₹{inr(short)} less than its share: {reason.strip()}", owner,
                         "Customer owes the insurer's shortfall")
    log_action(db, owner.role, owner.name, "INSURANCE_SHORT",
               f"Claim {claim.claim_number} closed ₹{inr(short)} short on Invoice {inv.invoice_number}: "
               f"{'customer pays' if action == 'customer_pays' else 'waived'} ({reason.strip()})",
               user_id=owner.id, entity="Invoice", entity_id=inv.id)
    return claim


def receivables(db: Session, status: str | None = None) -> list[dict]:
    q = select(InsuranceClaim).where(InsuranceClaim.mode == "cashless").order_by(InsuranceClaim.created_at)
    q = q.where(InsuranceClaim.status == status) if status else q.where(InsuranceClaim.status.in_(OPEN))
    out = []
    for claim in db.scalars(q):
        inv = db.get(Invoice, claim.invoice_id) if claim.invoice_id else None
        booking = db.get(Booking, claim.booking_id)
        row = to_dict(db, claim)
        row.update(
            invoiceNumber=inv.invoice_number if inv else None, share=(inv.insurer_share if inv else claim.approved_amount) or 0,
            customerName=(inv.customer_name if inv else booking.customer_name if booking else ""),
            customerPhone=(inv.customer_phone if inv else booking.customer_phone if booking else ""),
            vehicle=(inv.vehicle_details if inv else f"{booking.vehicle_brand} {booking.vehicle_model}" if booking else ""),
            daysOpen=(utcnow() - claim.created_at).days,
        )
        out.append(row)
    return out
