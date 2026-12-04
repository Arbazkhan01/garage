"""Udhaar: a car may leave with money still owed only when the owner approves it (see docs/superpowers/specs/
2026-12-04-udhaar-core-design.md). The amount owed is always the invoice's remaining balance; this module only
records approvals on top of it and answers "may this car go?"."""
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import DueApproval, Invoice, Payment, User, utcnow
from ..permissions import ADMIN, STAFF, has_permission
from .common import ServiceError, inr, log_action, new_id, notify_admins, notify_user
from .invoices import remaining

CREDIT = "credit.approve"


class DueNotCovered(ServiceError):
    """409 with a machine-readable code so the UI can open the udhaar form."""

    def __init__(self, uncovered_amount: int):
        super().__init__(f"₹{inr(uncovered_amount)} is still due. Get the owner's udhaar approval first.", 409)
        self.extra = {"code": "DUE_NEEDS_APPROVAL", "uncovered": uncovered_amount}


def uncovered(db: Session, invoice: Invoice) -> int:
    """Balance not yet paid and not already in a driver's hand (pending driver money settles when verified)."""
    held = db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0))
        .where(Payment.invoice_id == invoice.id, Payment.gateway == "driver", Payment.status == "pending")
    ) or 0
    return max(0, remaining(invoice) - held)


def approved_for(db: Session, invoice: Invoice) -> DueApproval | None:
    return db.scalar(
        select(DueApproval).where(DueApproval.invoice_id == invoice.id, DueApproval.status == "approved")
        .order_by(DueApproval.decided_at.desc(), DueApproval.created_at.desc())
    )


def pending_for(db: Session, invoice: Invoice) -> DueApproval | None:
    return db.scalar(select(DueApproval).where(DueApproval.invoice_id == invoice.id, DueApproval.status == "pending"))


def latest_for(db: Session, invoice: Invoice) -> DueApproval | None:
    return db.scalar(select(DueApproval).where(DueApproval.invoice_id == invoice.id).order_by(DueApproval.created_at.desc()))


def is_covered(db: Session, invoice: Invoice) -> bool:
    owed = uncovered(db, invoice)
    if owed <= 0:
        return True
    approval = approved_for(db, invoice)
    return approval is not None and approval.amount >= owed


def assert_covered(db: Session, invoice: Invoice | None, missing_invoice: str = "Make the invoice first") -> None:
    """Every way a car is handed back calls this. Raises unless nothing is owed or the owner approved udhaar."""
    if invoice is None:
        raise ServiceError(missing_invoice, 409)
    if not is_covered(db, invoice):
        raise DueNotCovered(uncovered(db, invoice))


def _check_promise(promise_date: str) -> None:
    if promise_date < date.today().isoformat():
        raise ServiceError("The promise date can't be in the past", 422)


def request(db: Session, invoice: Invoice, reason: str, promise_date: str, source: str, actor: User,
            pickup_request_id: str | None = None) -> DueApproval:
    _check_promise(promise_date)
    owed = uncovered(db, invoice)
    if owed <= 0 or is_covered(db, invoice):
        raise ServiceError("Nothing to approve: this bill is paid or already has udhaar approval", 409)
    if pending_for(db, invoice):
        raise ServiceError("An udhaar request for this bill is already waiting for the owner", 409)
    approval = DueApproval(
        id=new_id("due"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=owed, reason=reason.strip(),
        promise_date=promise_date, source=source, pickup_request_id=pickup_request_id,
        requested_by_id=actor.id, requested_by_name=actor.name, requested_by_role=actor.role, status="pending",
    )
    db.add(approval)
    db.flush()  # sessions don't autoflush here; later checks in this request must see it
    who = "Driver" if source == "driver" else "Counter"
    notify_admins(db, "Udhaar approval needed",
                  f"{who} ({actor.name}): {invoice.customer_name} wants to take the car with ₹{inr(owed)} unpaid on "
                  f"Invoice #{invoice.invoice_number}. Reason: {approval.reason}. Promise: {promise_date}.",
                  "warning", "/admin", permission=CREDIT)
    log_action(db, actor.role, actor.name, "DUE_REQUESTED",
               f"Udhaar of ₹{inr(owed)} requested for Invoice {invoice.invoice_number} until {promise_date}: {approval.reason}",
               user_id=actor.id, entity="Invoice", entity_id=invoice.id)
    return approval


def approver_emails(db: Session) -> list[str]:
    users = db.scalars(select(User).where(User.role.in_((ADMIN, STAFF)), User.is_active.is_(True)))
    return [u.email for u in users if u.email and has_permission(u, CREDIT)]


def request_email(approval: DueApproval, invoice: Invoice) -> tuple[str, str]:
    subject = f"Udhaar approval needed: ₹{inr(approval.amount)} on Invoice #{invoice.invoice_number}"
    body = (
        f"{approval.requested_by_name} ({approval.source}) asks to let {invoice.customer_name} ({invoice.customer_phone}) "
        f"take the car with ₹{inr(approval.amount)} unpaid.\n\nReason: {approval.reason}\nPromised by: {approval.promise_date}\n\n"
        "Approve or reject it in the admin dashboard. Someone may be waiting with the car."
    )
    return subject, body


def _decide(db: Session, approval: DueApproval, owner: User, status: str, note: str | None) -> Invoice:
    if approval.status != "pending":
        raise ServiceError(f"This request is already {approval.status}", 409)
    approval.status, approval.decided_by_name, approval.decided_at = status, owner.name, utcnow()
    approval.decision_note = (note or "").strip() or None
    db.flush()
    return db.get(Invoice, approval.invoice_id)


def _tell_customer(db: Session, approval: DueApproval, invoice: Invoice) -> None:
    notify_user(db, invoice.customer_email, "Payment due",
                f"₹{inr(approval.amount)} is due on Invoice #{invoice.invoice_number} by {approval.promise_date}.", "info")


def approve(db: Session, approval: DueApproval, owner: User, note: str | None) -> DueApproval:
    bill = db.get(Invoice, approval.invoice_id)
    if approval.status == "pending" and bill is not None and uncovered(db, bill) <= 0:
        raise ServiceError("Nothing is owed on this bill any more, so there is nothing to approve", 409)
    invoice = _decide(db, approval, owner, "approved", note)
    notify_user(db, approval.requested_by_id, "Udhaar approved",
                f"{owner.name} approved udhaar of ₹{inr(approval.amount)} on Invoice #{invoice.invoice_number}. You can hand over the car.",
                "success")
    _tell_customer(db, approval, invoice)
    log_action(db, owner.role, owner.name, "DUE_APPROVED",
               f"Udhaar of ₹{inr(approval.amount)} approved for Invoice {invoice.invoice_number} until {approval.promise_date}",
               user_id=owner.id, entity="Invoice", entity_id=invoice.id)
    return approval


def reject(db: Session, approval: DueApproval, owner: User, reason: str) -> DueApproval:
    invoice = _decide(db, approval, owner, "rejected", reason)
    notify_user(db, approval.requested_by_id, "Udhaar not approved",
                f"{owner.name} did not approve udhaar on Invoice #{invoice.invoice_number}: {approval.decision_note}", "warning")
    log_action(db, owner.role, owner.name, "DUE_REJECTED",
               f"Udhaar of ₹{inr(approval.amount)} rejected for Invoice {invoice.invoice_number}: {approval.decision_note}",
               user_id=owner.id, entity="Invoice", entity_id=invoice.id)
    return approval


def approve_inline(db: Session, invoice: Invoice, owner: User, reason: str, promise_date: str, source: str) -> DueApproval:
    """The owner at the counter: request and approval in one step."""
    if not has_permission(owner, CREDIT):
        raise ServiceError("Only the owner can approve udhaar", 403)
    _check_promise(promise_date)
    cancel_pending(db, invoice)
    approval = DueApproval(
        id=new_id("due"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=uncovered(db, invoice),
        reason=reason.strip(), promise_date=promise_date, source=source, requested_by_id=owner.id,
        requested_by_name=owner.name, requested_by_role=owner.role, status="approved",
        decided_by_name=owner.name, decided_at=utcnow(),
    )
    db.add(approval)
    db.flush()
    _tell_customer(db, approval, invoice)
    log_action(db, owner.role, owner.name, "DUE_APPROVED",
               f"Udhaar of ₹{inr(approval.amount)} approved at handover for Invoice {invoice.invoice_number} until {promise_date}: {approval.reason}",
               user_id=owner.id, entity="Invoice", entity_id=invoice.id)
    return approval


def cancel_pending(db: Session, invoice: Invoice) -> None:
    for approval in db.scalars(select(DueApproval).where(DueApproval.invoice_id == invoice.id, DueApproval.status == "pending")):
        approval.status, approval.decided_at = "cancelled", utcnow()
    db.flush()


def after_driver_money_rejected(db: Session, invoice: Invoice, payment: Payment, staff: User) -> DueApproval | None:
    """The car already left on driver money the office has now rejected: put the debt in the khata and tell the owner."""
    from ..models import Booking, PickupDropRequest  # local: keep the module header small

    db.flush()  # the rejection must be visible to the queries below (autoflush is off)
    booking = db.get(Booking, invoice.booking_id)
    gone = (booking is not None and (booking.status or "").upper() == "COMPLETED") or db.scalar(
        select(PickupDropRequest.id).where(PickupDropRequest.booking_id == invoice.booking_id, PickupDropRequest.status == "DELIVERED"))
    owed = uncovered(db, invoice)
    if not gone or owed <= 0 or is_covered(db, invoice):
        return None
    cancel_pending(db, invoice)
    approval = DueApproval(
        id=new_id("due"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=owed,
        reason=f"Driver {payment.payer_name}'s {payment.method} collection of ₹{inr(payment.amount)} was rejected after the car was delivered: {payment.note}",
        promise_date=date.today().isoformat(), source="driver_rejected", requested_by_id=staff.id,
        requested_by_name=staff.name, requested_by_role=staff.role, status="approved",
        decided_by_name=staff.name, decided_at=utcnow(), decision_note="Recorded automatically: the car had already left.",
    )
    db.add(approval)
    db.flush()
    notify_admins(db, "Money owed after a rejected driver collection",
                  f"Invoice #{invoice.invoice_number} ({invoice.customer_name}): ₹{inr(owed)} is owed. The driver's collection was rejected "
                  "after the car was delivered. It is now in the Baaki khata.", "warning", "/admin", permission=CREDIT)
    log_action(db, staff.role, staff.name, "DUE_AFTER_REJECTED_COLLECTION",
               f"₹{inr(owed)} owed on Invoice {invoice.invoice_number} after a rejected driver collection; added to the khata.",
               user_id=staff.id, entity="Invoice", entity_id=invoice.id)
    return approval


def latest_for_counter(db: Session, invoice: Invoice) -> DueApproval | None:
    """Latest request on the bill, unless it was cancelled (for the counter dialog to pick up where it left off)."""
    approval = latest_for(db, invoice)
    return approval if approval is not None and approval.status != "cancelled" else None


def promise_dates(db: Session, invoices: list[Invoice]) -> dict[str, str]:
    """invoice id -> promise date of its approved udhaar, for invoices still owing money (one query)."""
    owing = [i.id for i in invoices if remaining(i) > 0]
    if not owing:
        return {}
    rows = db.execute(
        select(DueApproval.invoice_id, DueApproval.promise_date, DueApproval.decided_at)
        .where(DueApproval.invoice_id.in_(owing), DueApproval.status == "approved")
        .order_by(DueApproval.decided_at)
    )
    return {inv_id: promise for inv_id, promise, _ in rows}  # later approvals overwrite earlier ones


# ------------------------------------------------------------------ Baaki khata
def customer_key(phone: str | None, email: str | None) -> str:
    """One customer however the phone was typed: its last 10 digits, else the lower-cased email."""
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    return digits[-10:] if len(digits) >= 10 else (email or "").strip().lower()


def open_dues(db: Session) -> list[dict]:
    """Every approved udhaar with money still owed, grouped per customer, overdue first then biggest."""
    today = date.today()
    rows = db.execute(
        select(DueApproval, Invoice).join(Invoice, Invoice.id == DueApproval.invoice_id)
        .where(DueApproval.status == "approved").order_by(DueApproval.decided_at)
    )
    latest: dict[str, tuple[DueApproval, Invoice]] = {}
    for approval, inv in rows:
        if remaining(inv) > 0:
            latest[inv.id] = (approval, inv)  # later approvals of the same bill win

    customers: dict[str, dict] = {}
    for approval, inv in latest.values():
        key = customer_key(inv.customer_phone, inv.customer_email)
        c = customers.setdefault(key, {
            "customerKey": key, "customerName": inv.customer_name, "customerPhone": inv.customer_phone,
            "customerEmail": inv.customer_email, "totalDue": 0, "oldestPromiseDate": None, "overdue": False, "invoices": [],
        })
        approved_at = approval.decided_at or approval.created_at
        c["invoices"].append({
            "invoiceId": inv.id, "invoiceNumber": inv.invoice_number, "bookingId": inv.booking_id, "vehicle": inv.vehicle_details,
            "total": inv.total, "paid": inv.paid_amount or 0, "remaining": remaining(inv), "promiseDate": approval.promise_date,
            "approvedBy": approval.decided_by_name, "approvedAt": approved_at.isoformat(timespec="seconds") + "Z",
            "daysSinceApproval": (today - approved_at.date()).days, "reason": approval.reason,
        })
        c["totalDue"] += remaining(inv)
        if c["oldestPromiseDate"] is None or approval.promise_date < c["oldestPromiseDate"]:
            c["oldestPromiseDate"] = approval.promise_date
        c["overdue"] = c["overdue"] or approval.promise_date < today.isoformat()
    return sorted(customers.values(), key=lambda c: (not c["overdue"], -c["totalDue"]))


def due_by_customer(db: Session) -> dict[str, int]:
    return {c["customerKey"]: c["totalDue"] for c in open_dues(db)}


def overdue_for(db: Session, phone: str | None, email: str | None) -> dict | None:
    key = customer_key(phone, email)
    return next((c for c in open_dues(db) if c["customerKey"] == key and c["overdue"]), None)


def advance_by_booking(db: Session, booking_ids: list[str]) -> dict[str, int]:
    """booking id -> money taken before its bill (pending + confirmed), one query."""
    if not booking_ids:
        return {}
    rows = db.execute(
        select(Payment.booking_id, func.sum(Payment.amount))
        .where(Payment.booking_id.in_(booking_ids), Payment.invoice_id.is_(None), Payment.status.in_(("pending", "success")))
        .group_by(Payment.booking_id)
    )
    return {bid: int(total or 0) for bid, total in rows}
