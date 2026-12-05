"""Part 3: an advance before work starts (see docs/superpowers/specs/2026-12-04-advance-rules-insurance-design.md).

Rule 1: a quotation of `quoteThreshold` or more needs `percent`% of it before work starts.
Rule 2: a customer with old dues (bills whose car has left) or an earlier owner waiver must clear the old dues and
pay `percent`% before work starts.
The gate (`mark_work_started`) runs only on the FIRST start of work (booking.work_started_at empty), so QC rework
and resuming after additional work are never blocked. The owner (credit.approve) may override with a reason.
"""
import math

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Booking, InsuranceClaim, Invoice, InvoiceWaiver, Payment, Quotation, Setting, User, utcnow
from . import dues
from .common import ServiceError, log_action

DEFAULT_RULES = {"enabled": True, "quoteThreshold": 10000, "percent": 50}
SETTING_KEY = "advance_rules"


class AdvanceNeeded(ServiceError):
    """409 with code ADVANCE_NEEDED and the requirement, so the UI can show what to collect."""

    def __init__(self, req: dict):
        what = []
        if req["oldDuesTotal"] > 0:
            what.append(f"old dues of ₹{req['oldDuesTotal']:,}")
        if req["missing"] > 0:
            what.append(f"an advance of ₹{req['missing']:,}")
        super().__init__(f"Collect {' and '.join(what) or 'the advance'} before work starts.", 409)
        self.extra = {"code": "ADVANCE_NEEDED", **req}


def rules(db: Session) -> dict:
    row = db.get(Setting, SETTING_KEY)
    return {**DEFAULT_RULES, **((row.value or {}) if row else {})}


def save_rules(db: Session, value: dict, actor: User) -> dict:
    row = db.get(Setting, SETTING_KEY)
    if row is None:
        db.add(Setting(key=SETTING_KEY, value=value))
    else:
        row.value = value
    log_action(db, actor.role, actor.name, "ADVANCE_RULES", f"Advance rules set to {value}", user_id=actor.id, entity="Setting")
    db.flush()
    return rules(db)


def _cashless_claim(db: Session, booking: Booking) -> InsuranceClaim | None:
    return db.scalar(select(InsuranceClaim).where(InsuranceClaim.booking_id == booking.id, InsuranceClaim.mode == "cashless"))


def _base(db: Session, booking: Booking) -> tuple[int, bool]:
    """(amount the percentage applies to, whether rule 1 may apply). Approved quotation, else the booking estimate;
    a cashless claim takes out the insurer's approved amount, or switches rule 1 off while it isn't known yet."""
    quote = db.scalar(select(Quotation).where(Quotation.booking_id == booking.id, Quotation.status == "approved"))
    base = quote.total if quote else int((booking.price_breakdown or {}).get("grandTotal") or 0)
    claim = _cashless_claim(db, booking)
    if claim is not None:
        if claim.approved_amount is None:
            return base, False
        base = max(0, base - claim.approved_amount)
    return base, True


def _paid(db: Session, booking: Booking) -> int:
    """Advance in hand for this booking: confirmed, or still with a driver (as at handover)."""
    rows = db.scalars(select(Payment).where(Payment.booking_id == booking.id, Payment.invoice_id.is_(None)))
    return sum(p.amount for p in rows if p.status == "success" or (p.status == "pending" and p.gateway == "driver"))


def _owner_waived(db: Session, key: str) -> bool:
    rows = db.execute(select(Invoice.customer_phone, Invoice.customer_email).join(InvoiceWaiver, InvoiceWaiver.invoice_id == Invoice.id)
                      .where(InvoiceWaiver.undone_at.is_(None), InvoiceWaiver.source == "owner"))
    return any(dues.customer_key(phone, email) == key for phone, email in rows)


def requirement(db: Session, booking: Booking) -> dict:
    r = rules(db)
    base, rule1 = _base(db, booking)
    paid = _paid(db, booking)
    key = dues.customer_key(booking.customer_phone, booking.customer_email)
    old = dues.past_dues_for_customer(db, booking.customer_phone, booking.customer_email, exclude_booking_id=booking.id)
    old_total = sum(p["remaining"] for p in old)
    reasons: list[str] = []
    required = 0
    if r.get("enabled"):
        pct = math.ceil(base * int(r.get("percent", 0)) / 100)
        if rule1 and base >= int(r.get("quoteThreshold", 0)):
            reasons.append("big_quote")
            required = pct
        if old_total > 0:
            reasons.append("owes_money")
        if _owner_waived(db, key):
            reasons.append("waived_before")
        # Rule 2's percentage needs a known base: a cashless job without the insurer's amount only clears old dues.
        if rule1 and ("owes_money" in reasons or "waived_before" in reasons):
            required = max(required, pct)
    else:
        old, old_total = [], 0
    override = None
    if booking.advance_override_at:
        override = {"reason": booking.advance_override_reason, "by": booking.advance_override_by,
                    "at": booking.advance_override_at.isoformat(timespec="seconds") + "Z"}
    missing = max(0, required - paid)
    return {
        "required": required, "paid": paid, "missing": missing, "base": base, "reasons": reasons,
        "oldDues": old, "oldDuesTotal": old_total, "override": override,
        "canStart": bool(override) or (missing == 0 and old_total == 0),
        "workStarted": booking.work_started_at is not None,
    }


def for_customer(req: dict) -> dict:
    """What the customer sees: amounts only (no internal reasons, no other bills' details)."""
    return {k: req[k] for k in ("required", "paid", "missing", "oldDuesTotal", "canStart", "workStarted")}


def mark_work_started(db: Session, booking: Booking) -> None:
    """Call before a booking enters WORK_IN_PROGRESS. First start only: refuses while the advance is missing."""
    if booking.work_started_at is not None:
        return
    req = requirement(db, booking)
    if not req["canStart"]:
        raise AdvanceNeeded(req)
    booking.work_started_at = utcnow()


def override(db: Session, booking: Booking, reason: str, owner: User) -> dict:
    booking.advance_override_reason = reason.strip()
    booking.advance_override_by = owner.name
    booking.advance_override_at = utcnow()
    log_action(db, owner.role, owner.name, "ADVANCE_OVERRIDE",
               f"Work on booking {booking.id} may start without the advance: {booking.advance_override_reason}",
               user_id=owner.id, entity="Booking", entity_id=booking.id)
    db.flush()
    return requirement(db, booking)
