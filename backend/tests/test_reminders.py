"""Dues part 2: daily reminder list (WhatsApp, marked by staff), Call personally list, daily email job."""
from datetime import date, timedelta
from itertools import count

import pytest

from app.config import get_settings
from app.services import mailer

from .test_dues import _at_ist, credit_on, future  # noqa: F401  (fixtures/helpers shared with the dues tests)
from .test_staff import make_staff

_n = count(1)


@pytest.fixture(autouse=True)
def _online_off(monkeypatch):
    monkeypatch.setattr(get_settings(), "online_payments", False)


@pytest.fixture(autouse=True)
def outbox(monkeypatch):
    sent: list[tuple[str, str, str]] = []
    monkeypatch.setattr(mailer, "enabled", lambda: True)
    monkeypatch.setattr(mailer, "send", lambda to, subject, body: sent.append((to, subject, body)) or True)
    return sent


def phone() -> str:
    return f"+91 91111 {next(_n):05d}"


def day(d: date, monkeypatch, hour=10):
    _at_ist(monkeypatch, d.year, d.month, d.day, hour)


def owing(client, admin, monkeypatch, start: date, promise: date):
    """A customer with approved credit created on `start`, promised for `promise`. Returns (booking, invoice, key)."""
    day(start, monkeypatch)
    b, inv = credit_on(client, admin, promise=promise.isoformat(), phone=phone())
    return b, inv, "".join(ch for ch in b["customerPhone"] if ch.isdigit())[-10:]


def today_row(client, admin, key):
    rows = client.get("/api/dues/reminders/today", headers=admin).json()
    return next((r for r in rows if r["customerKey"] == key), None)


def mark(client, admin, key, stage):
    return client.post("/api/dues/reminders", headers=admin, json={"customerKey": key, "stage": stage})


BASE = date(2027, 1, 10)


def test_stage_boundaries():
    from app.services.reminders import stage
    t = BASE
    got = [stage(t + timedelta(days=k), t) for k in (1, 0, -1, -14, -15, 2)]
    assert got == ["due_tomorrow", "due_today", "overdue", "overdue", "final", None]


def test_today_list_includes_due_tomorrow_then_due_today(client, admin, monkeypatch):
    _, _, key = owing(client, admin, monkeypatch, BASE, BASE + timedelta(days=1))
    row = today_row(client, admin, key)
    assert row and row["stage"] == "due_tomorrow"
    assert mark(client, admin, key, "due_tomorrow").status_code == 200
    assert today_row(client, admin, key) is None
    day(BASE + timedelta(days=1), monkeypatch)
    assert today_row(client, admin, key)["stage"] == "due_today"


def test_overdue_repeats_every_3_days(client, admin, monkeypatch):
    _, _, key = owing(client, admin, monkeypatch, BASE, BASE)
    day(BASE + timedelta(days=2), monkeypatch)
    assert today_row(client, admin, key)["stage"] == "overdue"
    mark(client, admin, key, "overdue")
    for k, listed in ((3, False), (4, False), (5, True)):
        day(BASE + timedelta(days=k), monkeypatch)
        assert (today_row(client, admin, key) is not None) is listed, k


def test_mark_sent_twice_logs_once(client, admin, monkeypatch):
    _, inv, key = owing(client, admin, monkeypatch, BASE, BASE)
    assert mark(client, admin, key, "due_today").json()["added"] == 1
    assert mark(client, admin, key, "due_today").json()["added"] == 0
    bill = next(i for c in client.get("/api/dues", headers=admin).json() for i in c["invoices"] if i["invoiceId"] == inv["id"])
    assert bill["lastReminder"]["channel"] == "whatsapp"


def test_message_has_upi_link_and_bills(client, admin, monkeypatch):
    import re
    from app.database import SessionLocal
    from app.models import Setting

    _, inv, key = owing(client, admin, monkeypatch, BASE, BASE)
    with SessionLocal() as db:
        brand = (db.get(Setting, "brand_info").value or {})
    row = today_row(client, admin, key)
    msg = row["message"]
    assert "upi://pay?" in msg and f"am={row['totalDue']}" in msg and inv["invoiceNumber"] in msg
    assert brand.get("phoneDisplay", "") in msg
    assert not re.search(r"udhaar|baaki|khata|namaste", msg, re.I)
    day(BASE + timedelta(days=20), monkeypatch)
    assert "final reminder" in today_row(client, admin, key)["message"].lower()


def test_call_list_after_two_finals(client, admin, monkeypatch):
    from app.database import SessionLocal
    from app.models import DueReminder

    _, inv, key = owing(client, admin, monkeypatch, BASE, BASE)
    day(BASE + timedelta(days=20), monkeypatch)
    mark(client, admin, key, "final")
    with SessionLocal() as db:
        db.add(DueReminder(id=f"rem-test-{next(_n)}", invoice_id=inv["id"], customer_key=key, channel="email",
                           stage="final", sent_by_name="system"))
        db.commit()
    rows = client.get("/api/dues/call-list", headers=admin).json()
    assert any(r["customerKey"] == key for r in rows)


def test_paid_customer_not_listed(client, admin, monkeypatch):
    _, inv, key = owing(client, admin, monkeypatch, BASE, BASE)
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    assert today_row(client, admin, key) is None


def test_reminder_endpoints_need_invoices_manage(client, admin):
    desk = make_staff(client, admin, f"desk.rem{next(_n)}@example.com", permissions=["invoices.view"])
    assert client.get("/api/dues/reminders/today", headers=desk).status_code == 403
    assert client.post("/api/dues/reminders", headers=desk, json={"customerKey": "1", "stage": "overdue"}).status_code == 403
    assert client.get("/api/dues/call-list", headers=desk).status_code == 403


# ------------------------------------------------------------------ Task 7: daily job
def test_daily_job_runs_once_per_day():
    from app.database import SessionLocal
    from app.services.reminders import claim_day

    d = date(2027, 3, 1)
    with SessionLocal() as db:
        assert claim_day(db, d) is True
        assert claim_day(db, d) is False
        assert claim_day(db, d + timedelta(days=1)) is True


def _emails_to(outbox, email):
    return [s for to, s, _ in outbox if to == email]


def test_daily_job_emails_by_schedule(client, admin, monkeypatch, outbox):
    from app.database import SessionLocal
    from app.services.reminders import run_daily

    monkeypatch.setattr(get_settings(), "due_reminder_emails", True)
    start = date(2027, 4, 1)
    b, _, _ = owing(client, admin, monkeypatch, start, start)
    email = b["customerEmail"]
    with SessionLocal() as db:
        run_daily(db, start)              # due today: email
        db.commit()
    assert len(_emails_to(outbox, email)) == 1
    with SessionLocal() as db:
        run_daily(db, start + timedelta(days=3))   # late, but last email 3 days ago: none
        db.commit()
    assert len(_emails_to(outbox, email)) == 1
    with SessionLocal() as db:
        run_daily(db, start + timedelta(days=7))   # 7 days since: email again
        db.commit()
    assert len(_emails_to(outbox, email)) == 2


def test_daily_job_inapp_and_call_list_without_smtp(client, admin, monkeypatch, outbox):
    from app.database import SessionLocal
    from app.models import DueReminder
    from app.services.reminders import run_daily

    monkeypatch.setattr(get_settings(), "due_reminder_emails", True)
    monkeypatch.setattr(mailer, "enabled", lambda: False)
    start = date(2027, 5, 1)
    b, inv, key = owing(client, admin, monkeypatch, start, start)
    with SessionLocal() as db:
        for k in (1, 2):
            db.add(DueReminder(id=f"rem-call-{k}-{next(_n)}", invoice_id=inv["id"], customer_key=key, channel="whatsapp",
                               stage="final", sent_by_name="Priya",
                               created_at=__import__("datetime").datetime(2027, 5, 16 + k, 6, 0)))
        db.commit()
    with SessionLocal() as db:
        result = run_daily(db, start + timedelta(days=20))
        db.commit()
    assert result["emails"] == 0 and not _emails_to(outbox, b["customerEmail"])
    notes = client.get("/api/notifications", headers=admin).json()
    assert any("call" in n["title"].lower() for n in notes)


def test_dev_mode_does_not_email_by_default(monkeypatch):
    """Review #6: with DEBUG on and DUE_REMINDER_EMAILS unset, customer emails are off; in production they are on."""
    from app.services.reminders import emails_on

    monkeypatch.setattr(get_settings(), "due_reminder_emails", None)
    monkeypatch.setattr(get_settings(), "debug", True)
    assert emails_on() is False
    monkeypatch.setattr(get_settings(), "debug", False)
    assert emails_on() is True
    monkeypatch.setattr(get_settings(), "debug", True)
    monkeypatch.setattr(get_settings(), "due_reminder_emails", True)
    assert emails_on() is True


def test_daily_job_keeps_progress_when_it_fails_midway(client, admin, monkeypatch, outbox):
    """Review #7: customers emailed before a failure keep their log, so they aren't emailed again next run."""
    from app.database import SessionLocal
    from app.models import DueReminder
    from app.services import reminders

    monkeypatch.setattr(get_settings(), "due_reminder_emails", True)
    start = date(2027, 7, 1)
    # inv1 is late (sorted before inv2, which is due today); the job fails on inv2.
    _, inv1, _ = owing(client, admin, monkeypatch, start - timedelta(days=1), start - timedelta(days=1))
    b2, inv2, _ = owing(client, admin, monkeypatch, start, start)
    real = reminders.notify_user

    def flaky(db, to, *args, **kw):
        if to == b2["customerEmail"]:
            raise RuntimeError("boom")
        return real(db, to, *args, **kw)

    monkeypatch.setattr(reminders, "notify_user", flaky)
    with SessionLocal() as db:
        with pytest.raises(RuntimeError):
            reminders.run_daily(db, start)
        db.rollback()
    with SessionLocal() as db:
        logged = db.query(DueReminder).filter(DueReminder.invoice_id.in_([inv1["id"], inv2["id"]])).count()
    assert logged == 1


def test_empty_due_reminder_emails_env_means_default(monkeypatch):
    """`.env.example` ships `DUE_REMINDER_EMAILS=` empty: that must mean "default", not crash the API at startup."""
    from app.config import Settings

    monkeypatch.setenv("DUE_REMINDER_EMAILS", "")
    assert Settings().due_reminder_emails is None
