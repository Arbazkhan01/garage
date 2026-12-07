"""Credit: a car may leave with money still owed only when the owner approves it (see the dues design docs in
docs/superpowers/specs/). The amount owed is always the invoice's remaining balance; this module only
records approvals on top of it and answers "may this car go?"."""
from datetime import date, timedelta, timezone

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..models import Booking, DueApproval, Invoice, InvoiceWaiver, Payment, PickupDropRequest, User, utcnow
from ..permissions import ADMIN, STAFF, has_permission
from . import common
from .common import ServiceError, inr, log_action, new_id, notify_admins, notify_user
from . import invoices as _invoices
from .invoices import remaining

CREDIT = "credit.approve"


class DueNotCovered(ServiceError):
    """409 with a machine-readable code so the UI can open the credit form."""

    def __init__(self, uncovered_amount: int, total_owed: int | None = None, past: list[dict] | None = None):
        total = uncovered_amount if total_owed is None else total_owed
        extra_text = " (including old bills)" if past else ""
        super().__init__(f"₹{inr(total)} is still due{extra_text}. Get the owner's credit approval first.", 409)
        self.extra = {"code": "DUE_NEEDS_APPROVAL", "uncovered": uncovered_amount, "totalOwed": total, "pastDues": past or []}


def uncovered(db: Session, invoice: Invoice) -> int:
    """Balance not yet paid and not already in a driver's hand (pending driver money settles when verified)."""
    return max(0, remaining(invoice) - _invoices.driver_held(db, invoice))


def approved_for(db: Session, invoice: Invoice) -> DueApproval | None:
    return db.scalar(
        select(DueApproval).where(DueApproval.invoice_id == invoice.id, DueApproval.status == "approved")
        .order_by(DueApproval.decided_at.desc(), DueApproval.created_at.desc())
    )


def pending_for(db: Session, invoice: Invoice) -> DueApproval | None:
    return db.scalar(select(DueApproval).where(DueApproval.invoice_id == invoice.id, DueApproval.status == "pending"))


def latest_for(db: Session, invoice: Invoice) -> DueApproval | None:
    return db.scalar(select(DueApproval).where(DueApproval.invoice_id == invoice.id).order_by(DueApproval.created_at.desc()))


# ------------------------------------------------------------------ old dues of the same customer
def _left_bills(db: Session, key: str, exclude_invoice_id: str | None = None, exclude_booking_id: str | None = None) -> list[Invoice]:
    q = select(Invoice).where(Invoice.remaining_amount > 0)
    if exclude_invoice_id:
        q = q.where(Invoice.id != exclude_invoice_id)
    if exclude_booking_id:
        q = q.where(Invoice.booking_id != exclude_booking_id)
    found = [b for b in db.scalars(q) if customer_key(b.customer_phone, b.customer_email) == key and uncovered(db, b) > 0 and car_left(db, b)]
    return sorted(found, key=lambda b: (b.date or "", b.invoice_number))


def past_bills(db: Session, invoice: Invoice) -> list[Invoice]:
    """The same customer's other bills whose car has already left and that still owe money, oldest first."""
    return _left_bills(db, customer_key(invoice.customer_phone, invoice.customer_email), exclude_invoice_id=invoice.id)


def past_dues_for_customer(db: Session, phone: str | None, email: str | None, exclude_booking_id: str | None = None) -> list[dict]:
    """Old dues of a customer (bills whose car has left), for a booking that may not have a bill yet."""
    return _describe(db, _left_bills(db, customer_key(phone, email), exclude_booking_id=exclude_booking_id))


def bills_of_customer(db: Session, invoice: Invoice) -> list[Invoice]:
    """The same customer's other bills (any state)."""
    key = customer_key(invoice.customer_phone, invoice.customer_email)
    rows = db.scalars(select(Invoice).where(Invoice.id != invoice.id))
    return [b for b in rows if customer_key(b.customer_phone, b.customer_email) == key]


def customer_collection_waiting(db: Session, invoice: Invoice, driver_name: str) -> bool:
    """This driver already has a drop collection for this customer waiting for the office (a cash retry)."""
    key = customer_key(invoice.customer_phone, invoice.customer_email)
    rows = db.execute(
        select(Invoice.customer_phone, Invoice.customer_email).join(Payment, Payment.invoice_id == Invoice.id)
        .where(Payment.gateway == "driver", Payment.status == "pending", Payment.payer_name == driver_name,
               or_(Payment.note.is_(None), Payment.note != _invoices.PREBILL_NOTE))
    )
    return any(customer_key(phone, email) == key for phone, email in rows)


def past_dues(db: Session, invoice: Invoice) -> list[dict]:
    return _describe(db, past_bills(db, invoice))


def _describe(db: Session, bills: list[Invoice]) -> list[dict]:
    promises = promise_dates(db, bills)
    today = common.ist_today()
    out = []
    for b in bills:
        promise = promises.get(b.id)
        late = (today - date.fromisoformat(promise)).days if promise else 0
        out.append({"invoiceId": b.id, "invoiceNumber": b.invoice_number, "remaining": uncovered(db, b),
                    "promiseDate": promise, "daysLate": max(0, late)})
    return out


def total_owed(db: Session, invoice: Invoice) -> int:
    """What must be paid or approved before this car goes: this bill plus old dues of the same customer."""
    return uncovered(db, invoice) + sum(uncovered(db, b) for b in past_bills(db, invoice))


def is_covered(db: Session, invoice: Invoice) -> bool:
    owed = total_owed(db, invoice)
    if owed <= 0:
        return True
    approval = approved_for(db, invoice)
    return approval is not None and approval.amount >= owed


def assert_covered(db: Session, invoice: Invoice | None, missing_invoice: str = "Make the invoice first") -> None:
    """Every way a car is handed back calls this. Raises unless nothing is owed or the owner approved credit."""
    if invoice is None:
        raise ServiceError(missing_invoice, 409)
    if not is_covered(db, invoice):
        raise DueNotCovered(uncovered(db, invoice), total_owed(db, invoice), past_dues(db, invoice))


def _check_promise(promise_date: str) -> None:
    if promise_date < common.ist_today().isoformat():
        raise ServiceError("The promise date can't be in the past", 422)


def request(db: Session, invoice: Invoice, reason: str, promise_date: str, source: str, actor: User,
            pickup_request_id: str | None = None) -> DueApproval:
    _check_promise(promise_date)
    owed = total_owed(db, invoice)
    if owed <= 0 or is_covered(db, invoice):
        raise ServiceError("Nothing to approve: this bill is paid or already has credit approval", 409)
    if pending_for(db, invoice):
        raise ServiceError("A credit request for this bill is already waiting for the owner", 409)
    approval = DueApproval(
        id=new_id("due"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=owed, reason=reason.strip(),
        promise_date=promise_date, source=source, pickup_request_id=pickup_request_id,
        requested_by_id=actor.id, requested_by_name=actor.name, requested_by_role=actor.role, status="pending",
    )
    db.add(approval)
    db.flush()  # sessions don't autoflush here; later checks in this request must see it
    who = "Driver" if source == "driver" else "Counter"
    notify_admins(db, "Credit approval needed",
                  f"{who} ({actor.name}): {invoice.customer_name} wants to take the car with ₹{inr(owed)} unpaid on "
                  f"Invoice #{invoice.invoice_number}. Reason: {approval.reason}. Promise: {promise_date}.",
                  "warning", "/admin", permission=CREDIT)
    log_action(db, actor.role, actor.name, "DUE_REQUESTED",
               f"Credit of ₹{inr(owed)} requested for Invoice {invoice.invoice_number} until {promise_date}: {approval.reason}",
               user_id=actor.id, entity="Invoice", entity_id=invoice.id)
    return approval


def approver_emails(db: Session) -> list[str]:
    users = db.scalars(select(User).where(User.role.in_((ADMIN, STAFF)), User.is_active.is_(True)))
    return [u.email for u in users if u.email and has_permission(u, CREDIT)]


def request_email(approval: DueApproval, invoice: Invoice) -> tuple[str, str]:
    subject = f"Credit approval needed: ₹{inr(approval.amount)} on Invoice #{invoice.invoice_number}"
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
    if approval.status == "pending" and bill is not None and total_owed(db, bill) <= 0:
        raise ServiceError("Nothing is owed on this bill any more, so there is nothing to approve", 409)
    invoice = _decide(db, approval, owner, "approved", note)
    notify_user(db, approval.requested_by_id, "Credit approved",
                f"{owner.name} approved credit of ₹{inr(approval.amount)} on Invoice #{invoice.invoice_number}. You can hand over the car.",
                "success")
    _tell_customer(db, approval, invoice)
    log_action(db, owner.role, owner.name, "DUE_APPROVED",
               f"Credit of ₹{inr(approval.amount)} approved for Invoice {invoice.invoice_number} until {approval.promise_date}",
               user_id=owner.id, entity="Invoice", entity_id=invoice.id)
    return approval


def reject(db: Session, approval: DueApproval, owner: User, reason: str) -> DueApproval:
    invoice = _decide(db, approval, owner, "rejected", reason)
    notify_user(db, approval.requested_by_id, "Credit not approved",
                f"{owner.name} did not approve credit on Invoice #{invoice.invoice_number}: {approval.decision_note}", "warning")
    log_action(db, owner.role, owner.name, "DUE_REJECTED",
               f"Credit of ₹{inr(approval.amount)} rejected for Invoice {invoice.invoice_number}: {approval.decision_note}",
               user_id=owner.id, entity="Invoice", entity_id=invoice.id)
    return approval


def approve_inline(db: Session, invoice: Invoice, owner: User, reason: str, promise_date: str, source: str) -> DueApproval:
    """The owner at the counter: request and approval in one step."""
    if not has_permission(owner, CREDIT):
        raise ServiceError("Only the owner can approve credit", 403)
    _check_promise(promise_date)
    cancel_pending(db, invoice)
    approval = DueApproval(
        id=new_id("due"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=total_owed(db, invoice),
        reason=reason.strip(), promise_date=promise_date, source=source, requested_by_id=owner.id,
        requested_by_name=owner.name, requested_by_role=owner.role, status="approved",
        decided_by_name=owner.name, decided_at=utcnow(),
    )
    db.add(approval)
    db.flush()
    _tell_customer(db, approval, invoice)
    log_action(db, owner.role, owner.name, "DUE_APPROVED",
               f"Credit of ₹{inr(approval.amount)} approved at handover for Invoice {invoice.invoice_number} until {promise_date}: {approval.reason}",
               user_id=owner.id, entity="Invoice", entity_id=invoice.id)
    return approval


def cancel_pending(db: Session, invoice: Invoice) -> None:
    for approval in db.scalars(select(DueApproval).where(DueApproval.invoice_id == invoice.id, DueApproval.status == "pending")):
        approval.status, approval.decided_at = "cancelled", utcnow()
    db.flush()


def after_driver_money_rejected(db: Session, invoice: Invoice, payment: Payment, staff: User) -> DueApproval | None:
    """The car already left on driver money the office has now rejected: put the debt in the Dues list and tell the owner."""
    db.flush()  # the rejection must be visible to the queries below (autoflush is off)
    gone = car_left(db, invoice)
    owed = uncovered(db, invoice)
    if not gone or owed <= 0 or is_covered(db, invoice):
        return None
    cancel_pending(db, invoice)
    approval = DueApproval(
        id=new_id("due"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=owed,
        reason=f"Driver {payment.payer_name}'s {payment.method} collection of ₹{inr(payment.amount)} was rejected after the car was delivered: {payment.note}",
        promise_date=common.ist_today().isoformat(), source="driver_rejected", requested_by_id=staff.id,
        requested_by_name=staff.name, requested_by_role=staff.role, status="approved",
        decided_by_name=staff.name, decided_at=utcnow(), decision_note="Recorded automatically: the car had already left.",
    )
    db.add(approval)
    db.flush()
    notify_admins(db, "Money owed after a rejected driver collection",
                  f"Invoice #{invoice.invoice_number} ({invoice.customer_name}): ₹{inr(owed)} is owed. The driver's collection was rejected "
                  "after the car was delivered. It is now in the Dues list.", "warning", "/admin", permission=CREDIT)
    log_action(db, staff.role, staff.name, "DUE_AFTER_REJECTED_COLLECTION",
               f"₹{inr(owed)} owed on Invoice {invoice.invoice_number} after a rejected driver collection; added to the Dues list.",
               user_id=staff.id, entity="Invoice", entity_id=invoice.id)
    return approval


def latest_for_counter(db: Session, invoice: Invoice) -> DueApproval | None:
    """Latest request on the bill, unless it was cancelled (for the counter dialog to pick up where it left off)."""
    approval = latest_for(db, invoice)
    return approval if approval is not None and approval.status != "cancelled" else None


def promise_dates(db: Session, invoices: list[Invoice]) -> dict[str, str]:
    """invoice id -> promise date of its approved credit, for invoices still owing money (one query)."""
    owing = [i.id for i in invoices if remaining(i) > 0]
    if not owing:
        return {}
    rows = db.execute(
        select(DueApproval.invoice_id, DueApproval.promise_date, DueApproval.decided_at)
        .where(DueApproval.invoice_id.in_(owing), DueApproval.status == "approved")
        .order_by(DueApproval.decided_at)
    )
    return {inv_id: promise for inv_id, promise, _ in rows}  # later approvals overwrite earlier ones


# ------------------------------------------------------------------ Dues list
def customer_key(phone: str | None, email: str | None) -> str:
    """One customer however the phone was typed: its last 10 digits, else the lower-cased email."""
    digits = "".join(ch for ch in (phone or "") if ch.isdigit())
    return digits[-10:] if len(digits) >= 10 else (email or "").strip().lower()


def open_dues(db: Session) -> list[dict]:
    """Every approved credit with money still owed, grouped per customer, overdue first then biggest."""
    today = common.ist_today()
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
            # stored in UTC; count days on the IST calendar like `today`, or approvals made after midnight IST read "1 day"
            "daysSinceApproval": (today - approved_at.replace(tzinfo=timezone.utc).astimezone(common.IST).date()).days,
            "reason": approval.reason,
        })
        c["totalDue"] += remaining(inv)
        if c["oldestPromiseDate"] is None or approval.promise_date < c["oldestPromiseDate"]:
            c["oldestPromiseDate"] = approval.promise_date
        c["overdue"] = c["overdue"] or approval.promise_date < today.isoformat()
    return sorted(customers.values(), key=lambda c: (not c["overdue"], -c["totalDue"]))


def due_by_customer(db: Session) -> dict[str, int]:
    return {c["customerKey"]: c["totalDue"] for c in open_dues(db)}


def open_dues_for(db: Session, phone: str | None, email: str | None) -> dict | None:
    """This customer's row in the Dues list (any open dues, late or not), or None."""
    key = customer_key(phone, email)
    return next((c for c in open_dues(db) if c["customerKey"] == key), None)


def waived_by_customer(db: Session) -> dict[str, int]:
    """Active (not undone) waivers summed per customer: shown as a warning on their next bookings."""
    out: dict[str, int] = {}
    rows = db.execute(select(InvoiceWaiver.amount, Invoice.customer_phone, Invoice.customer_email)
                      .join(Invoice, Invoice.id == InvoiceWaiver.invoice_id)
                      .where(InvoiceWaiver.undone_at.is_(None), InvoiceWaiver.source == "owner"))  # not insurer short-pays
    for amount, phone, email in rows:
        key = customer_key(phone, email)
        out[key] = out.get(key, 0) + amount
    return out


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


# ------------------------------------------------------------------ settlement waivers (owner only)
def car_left(db: Session, invoice: Invoice) -> bool:
    """The car of this bill was handed back: the booking is completed or its drop was delivered."""
    booking = db.get(Booking, invoice.booking_id)
    if booking is not None and (booking.status or "").upper() == "COMPLETED":
        return True
    return db.scalar(select(PickupDropRequest.id).where(
        PickupDropRequest.booking_id == invoice.booking_id, PickupDropRequest.status == "DELIVERED")) is not None


def waivers_for(db: Session, invoice: Invoice) -> list[InvoiceWaiver]:
    return list(db.scalars(select(InvoiceWaiver).where(InvoiceWaiver.invoice_id == invoice.id).order_by(InvoiceWaiver.created_at)))


def waiver_message(db: Session, invoice: Invoice) -> tuple[str, str]:
    """(subject, body) telling the customer about a waiver on their bill."""
    left = remaining(invoice)
    if left <= 0:
        return (f"Invoice #{invoice.invoice_number} settled",
                f"Your bill INV {invoice.invoice_number} is settled. Thank you.")
    promise = promise_dates(db, [invoice]).get(invoice.id)
    by = f" by {promise}" if promise else ""
    return (f"Invoice #{invoice.invoice_number} updated",
            f"₹{inr(invoice.waived_amount or 0)} was waived on Invoice #{invoice.invoice_number}; ₹{inr(left)} is still due{by}.")


def _after_balance_change(db: Session, invoice: Invoice) -> None:
    _invoices.refresh_status(db, invoice)
    db.flush()
    if uncovered(db, invoice) <= 0:
        cancel_pending(db, invoice)
    title, body = waiver_message(db, invoice)
    notify_user(db, invoice.customer_email, title, body, "info")


def waive(db: Session, invoice: Invoice, amount: int, reason: str, owner: User, request_id: str | None = None) -> InvoiceWaiver:
    """The owner lets part of the balance go (a settlement). Never more than what is owed and not already on its way."""
    if not has_permission(owner, CREDIT):
        raise ServiceError("Only the owner can waive money owed", 403)
    db.refresh(invoice, with_for_update=True)
    if request_id:
        same = db.scalar(select(InvoiceWaiver).where(InvoiceWaiver.invoice_id == invoice.id, InvoiceWaiver.request_id == request_id))
        if same:
            return same  # the same request sent again (double click, retry)
    on_its_way = _invoices.pending_money(db, invoice)
    cap = remaining(invoice) - on_its_way
    if amount > cap:
        extra = f" (₹{inr(on_its_way)} is already on its way and waiting to be confirmed)" if on_its_way else ""
        raise ServiceError(f"You can waive at most ₹{inr(max(cap, 0))}{extra}", 422)
    waiver = InvoiceWaiver(
        id=new_id("wav"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=amount, reason=reason.strip(),
        request_id=request_id, created_by_id=owner.id, created_by_name=owner.name,
    )
    db.add(waiver)
    invoice.waived_amount = (invoice.waived_amount or 0) + amount
    _after_balance_change(db, invoice)
    log_action(db, owner.role, owner.name, "DEBT_WAIVED",
               f"₹{inr(amount)} waived on Invoice {invoice.invoice_number}: {waiver.reason}",
               user_id=owner.id, entity="Invoice", entity_id=invoice.id)
    return waiver


def undo_waiver(db: Session, waiver: InvoiceWaiver, owner: User) -> InvoiceWaiver:
    """Put a waived amount back on the bill. If the car already left, the money goes into the Dues list."""
    if not has_permission(owner, CREDIT):
        raise ServiceError("Only the owner can undo a waiver", 403)
    if waiver.undone_at is not None:
        raise ServiceError("This waiver was already undone", 409)
    invoice = db.get(Invoice, waiver.invoice_id)
    db.refresh(invoice, with_for_update=True)
    invoice.waived_amount = max(0, (invoice.waived_amount or 0) - waiver.amount)
    waiver.undone_at, waiver.undone_by_name = utcnow(), owner.name
    _after_balance_change(db, invoice)
    log_action(db, owner.role, owner.name, "WAIVER_UNDONE",
               f"Waiver of ₹{inr(waiver.amount)} on Invoice {invoice.invoice_number} undone",
               user_id=owner.id, entity="Invoice", entity_id=invoice.id)
    auto_credit(db, invoice, "waiver_undone", f"Waiver of ₹{inr(waiver.amount)} undone after the car was delivered",
                owner, "Money owed again after a waiver was undone")
    return waiver


def auto_credit(db: Session, invoice: Invoice, source: str, reason: str, actor: User, title: str) -> DueApproval | None:
    """The car already left and the customer now owes more than any credit covers: record an approved credit (promise
    in 7 days) so the money shows in the Dues list and gets reminders, and tell the owner. None if nothing to do."""
    db.flush()
    if not car_left(db, invoice) or is_covered(db, invoice):
        return None
    owed = uncovered(db, invoice)
    approval = DueApproval(
        id=new_id("due"), invoice_id=invoice.id, booking_id=invoice.booking_id, amount=owed, reason=reason,
        promise_date=(common.ist_today() + timedelta(days=7)).isoformat(), source=source,
        requested_by_id=actor.id, requested_by_name=actor.name, requested_by_role=actor.role, status="approved",
        decided_by_name=actor.name, decided_at=utcnow(), decision_note="Recorded automatically: the car had already left.",
    )
    db.add(approval)
    db.flush()
    notify_admins(db, title, f"Invoice #{invoice.invoice_number} ({invoice.customer_name}): ₹{inr(owed)} is owed. It is in the Dues list.",
                  "warning", "/admin", permission=CREDIT)
    return approval
