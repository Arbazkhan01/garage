"""Payment reminders for money owed (see docs/superpowers/specs/2026-12-04-dues-reminders-design.md).

Staff work a daily "Remind today" list (one WhatsApp message per customer, marked sent by hand); customers in the
final stage who were reminded twice go to a "Call personally" list. A daily job (run_daily) emails the same
customers on a slower schedule. All dates are IST dates (common.ist_today)."""
from datetime import date, datetime, timedelta, timezone
from urllib.parse import quote

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..models import DueReminder, Setting, User
from ..config import get_settings
from . import common, dues, mailer
from .common import inr, new_id, notify_admins, notify_user

STAGES = ("due_tomorrow", "due_today", "overdue", "final")
REPEAT_DAYS = 3  # WhatsApp reminders to late customers
EMAIL_REPEAT_DAYS = 7
FINAL_AFTER_DAYS = 15
CALL_AFTER_FINALS = 2


def stage(promise: date, today: date) -> str | None:
    late = (today - promise).days
    if late == -1:
        return "due_tomorrow"
    if late == 0:
        return "due_today"
    if 1 <= late < FINAL_AFTER_DAYS:
        return "overdue"
    if late >= FINAL_AFTER_DAYS:
        return "final"
    return None


def _now_utc() -> datetime:
    """Now as naive UTC (the DB convention), taken from the patchable IST clock."""
    return common.ist_now().astimezone(timezone.utc).replace(tzinfo=None)


def _ist_day(stamp: datetime) -> date:
    return (stamp.replace(tzinfo=timezone.utc).astimezone(common.IST)).date()


def brand(db: Session) -> dict:
    row = db.get(Setting, "brand_info")
    return (row.value or {}) if row else {}


def message(customer: dict, stage_name: str, brand_info: dict, today: date) -> str:
    """The WhatsApp/email text for one customer: bills, total, date, one-tap UPI link and the garage phone."""
    name = brand_info.get("name", "our garage")
    total = customer["totalDue"]
    bills = "\n".join(f"- Invoice {i['invoiceNumber']}: ₹{inr(i['remaining'])}" for i in customer["invoices"])
    promise = date.fromisoformat(customer["oldestPromiseDate"])
    late = (today - promise).days
    when = {
        "due_tomorrow": f"is due tomorrow ({promise.isoformat()})",
        "due_today": "is due today",
    }.get(stage_name, f"was due on {promise.isoformat()} ({late} days ago)")
    lines = [f"Hello {customer['customerName']}, this is {name}.", f"₹{inr(total)} {when}:", bills]
    upi = brand_info.get("upiId")
    if upi:
        link = f"upi://pay?pa={upi}&pn={quote(name)}&am={total}&cu=INR&tn={quote('Dues ' + customer['customerName'])}"
        lines.append(f"Pay by UPI: {link}")
    if stage_name == "final":
        lines.append("This is a final reminder. Please pay or call us to arrange payment.")
    phone = brand_info.get("phoneDisplay")
    if phone:
        lines.append(f"Questions? Call us on {phone}.")
    return "\n".join(lines)


def _bill_ids(customer: dict) -> list[str]:
    return [i["invoiceId"] for i in customer["invoices"]]


def _rows(db: Session, invoice_ids: list[str], channel: str | None = None) -> list[DueReminder]:
    q = select(DueReminder).where(DueReminder.invoice_id.in_(invoice_ids)).order_by(DueReminder.created_at.desc())
    if channel:
        q = q.where(DueReminder.channel == channel)
    return list(db.scalars(q))


def _last(rows: list[DueReminder]) -> dict | None:
    if not rows:
        return None
    r = rows[0]
    return {"channel": r.channel, "stage": r.stage, "at": r.created_at.isoformat(timespec="seconds") + "Z", "by": r.sent_by_name}


def _customer_stage(customer: dict, today: date) -> str | None:
    return stage(date.fromisoformat(customer["oldestPromiseDate"]), today)


def _due_again(rows: list[DueReminder], stage_name: str, today: date, repeat_days: int) -> bool:
    """Should this customer be reminded today, given earlier reminders of one channel?"""
    if stage_name in ("due_tomorrow", "due_today"):
        return not any(r.stage == stage_name for r in rows)
    return not rows or (today - _ist_day(rows[0].created_at)).days >= repeat_days


def today_list(db: Session, today: date) -> list[dict]:
    info = brand(db)
    out = []
    for c in dues.open_dues(db):
        st = _customer_stage(c, today)
        if st is None:
            continue
        whatsapp = _rows(db, _bill_ids(c), "whatsapp")
        if not _due_again(whatsapp, st, today, REPEAT_DAYS):
            continue
        out.append({
            "customerKey": c["customerKey"], "customerName": c["customerName"], "customerPhone": c["customerPhone"],
            "stage": st, "totalDue": c["totalDue"], "daysLate": max(0, (today - date.fromisoformat(c["oldestPromiseDate"])).days),
            "invoices": c["invoices"], "lastReminder": _last(_rows(db, _bill_ids(c))), "message": message(c, st, info, today),
        })
    return sorted(out, key=lambda r: (-r["daysLate"], -r["totalDue"]))


def _log(db: Session, customer: dict, channel: str, stage_name: str, by: str) -> int:
    for invoice_id in _bill_ids(customer):
        db.add(DueReminder(id=new_id("rem"), invoice_id=invoice_id, customer_key=customer["customerKey"], channel=channel,
                           stage=stage_name, sent_by_name=by, created_at=_now_utc()))
    db.flush()
    return len(customer["invoices"])


def mark_sent(db: Session, customer_key: str, stage_name: str, staff: User) -> int:
    """Staff sent the WhatsApp message. Logged once per customer, stage and IST day (double taps add nothing)."""
    customer = next((c for c in dues.open_dues(db) if c["customerKey"] == customer_key), None)
    if customer is None:
        return 0
    today = common.ist_today()
    already = [r for r in _rows(db, _bill_ids(customer), "whatsapp") if r.stage == stage_name and _ist_day(r.created_at) == today]
    if already:
        return 0
    return _log(db, customer, "whatsapp", stage_name, staff.name)


def call_list(db: Session, today: date) -> list[dict]:
    out = []
    for c in dues.open_dues(db):
        if _customer_stage(c, today) != "final":
            continue
        finals = [r for r in _rows(db, _bill_ids(c)) if r.stage == "final" and r.channel in ("whatsapp", "email")]
        if len({(r.channel, _ist_day(r.created_at)) for r in finals}) >= CALL_AFTER_FINALS:
            out.append({"customerKey": c["customerKey"], "customerName": c["customerName"], "customerPhone": c["customerPhone"],
                        "totalDue": c["totalDue"], "daysLate": (today - date.fromisoformat(c["oldestPromiseDate"])).days,
                        "invoices": c["invoices"], "lastReminder": _last(_rows(db, _bill_ids(c)))})
    return sorted(out, key=lambda r: -r["daysLate"])


def last_by_invoice(db: Session, invoice_ids: list[str]) -> dict[str, dict]:
    """invoice id -> its latest reminder (for the Dues list)."""
    out: dict[str, dict] = {}
    for r in _rows(db, invoice_ids):
        out.setdefault(r.invoice_id, _last([r]))
    return out


# ------------------------------------------------------------------ daily job (emails + in-app + owner's call list)
def emails_on() -> bool:
    """Customer reminder emails: DUE_REMINDER_EMAILS if set, else on only outside DEBUG mode."""
    s = get_settings()
    return (not s.debug) if s.due_reminder_emails is None else bool(s.due_reminder_emails)


def _claim_key(today: date) -> str:
    return f"due_reminders_run:{today.isoformat()}"


def release_day(db: Session, today: date) -> None:
    """Undo a claim after a failed run, so a later tick retries (already-logged customers are skipped)."""
    row = db.get(Setting, _claim_key(today))
    if row is not None:
        db.delete(row)
        db.commit()


def claim_day(db: Session, today: date) -> bool:
    """True for exactly one caller per IST day, across restarts and server processes (a unique settings key)."""
    db.add(Setting(key=_claim_key(today), value=True))
    try:
        db.commit()
        return True
    except IntegrityError:
        db.rollback()
        return False


def run_daily(db: Session, today: date) -> dict:
    """Remind customers by email (and in-app): the day before, on the day, then every 7 days while late.
    Then tell the owner if anyone is on the Call personally list. Each customer is committed as soon as they are
    reminded, so a failure part-way never re-sends to those already done."""
    send_email = emails_on() and mailer.enabled()
    info = brand(db)
    counts = {"emails": 0, "inapp": 0, "callList": 0}
    for c in dues.open_dues(db):
        st = _customer_stage(c, today)
        if st is None:
            continue
        earlier = [r for r in _rows(db, _bill_ids(c)) if r.channel in ("email", "inapp")]
        if not _due_again(earlier, st, today, EMAIL_REPEAT_DAYS):
            continue
        text = message(c, st, info, today)
        title = "Final payment reminder" if st == "final" else "Payment reminder"
        notify_user(db, c["customerEmail"], title, text, "warning")
        counts["inapp"] += 1
        emailed = bool(send_email and c["customerEmail"] and "@" in c["customerEmail"]
                       and mailer.send(c["customerEmail"], f"{title}: ₹{inr(c['totalDue'])} due", text))
        counts["emails"] += int(emailed)
        _log(db, c, "email" if emailed else "inapp", st, "system")
        db.commit()
    calls = call_list(db, today)
    counts["callList"] = len(calls)
    if calls:
        names = ", ".join(f"{c['customerName']} (₹{inr(c['totalDue'])})" for c in calls[:5])
        notify_admins(db, "Customers to call personally",
                      f"{len(calls)} customer(s) still owe money after final reminders: {names}. See Dues > Call personally.",
                      "warning", "/admin", permission=dues.CREDIT)
    return counts
