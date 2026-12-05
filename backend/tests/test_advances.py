"""Part 3: advance required before work starts (big quotes, customers who owe), owner override."""
import math
from itertools import count

import pytest

from app.config import get_settings
from app.services import mailer

from .test_dues import ask, credit_on, deliver, invoice, left_on_credit, make_invoice, new_booking, ready_job, waive  # noqa: F401
from .test_staff import make_staff

_n = count(1)


@pytest.fixture(autouse=True)
def _online_off(monkeypatch):
    monkeypatch.setattr(get_settings(), "online_payments", False)


@pytest.fixture(autouse=True)
def outbox(monkeypatch):
    sent = []
    monkeypatch.setattr(mailer, "enabled", lambda: True)
    monkeypatch.setattr(mailer, "send", lambda to, subject, body: sent.append((to, subject, body)) or True)
    return sent


def test_seeded_work_in_progress_has_started(client):
    from app.database import SessionLocal
    from app.models import Booking

    with SessionLocal() as db:
        rows = db.query(Booking).all()
        started = [b for b in rows if (b.status or "").upper() in ("WORK_IN_PROGRESS", "QUALITY_CHECK", "READY_FOR_DELIVERY", "COMPLETED")]
        fresh = [b for b in rows if (b.status or "").upper() in ("BOOKING_CONFIRMED", "PENDING", "CONFIRMED")]
        assert started and all(b.work_started_at for b in started)
        assert fresh and all(b.work_started_at is None for b in fresh)


from .test_dues import driver_trip, unpaid_invoice  # noqa: E402,F401


@pytest.fixture(autouse=True)
def _default_rules():
    """Each test starts with the default rules (some tests change them)."""
    from app.database import SessionLocal
    from app.models import Setting

    yield
    with SessionLocal() as db:
        row = db.get(Setting, "advance_rules")
        if row is not None:
            db.delete(row)
            db.commit()


def phone() -> str:
    return f"+91 94444 {next(_n):05d}"


def checked_in(client, admin, **kw):
    """A booking checked in and diagnosed (work not started). Returns (booking, job card, technician headers)."""
    n = next(_n)
    tech = make_staff(client, admin, f"adv.tech{n}@example.com", role="technician", name=f"Adv Tech {n}")
    tid = next(t["id"] for t in client.get("/api/technicians", headers=admin).json() if t["name"] == f"Adv Tech {n}")
    b = new_booking(client, phone=kw.pop("phone", None) or phone(), **kw)
    jc = client.post(f"/api/bookings/{b['id']}/check-in", json={"technicianId": tid}, headers=admin).json()["jobCard"]
    assert client.post(f"/api/job-cards/{jc['id']}/status", json={"status": "DIAGNOSIS"}, headers=tech).status_code == 200
    return b, jc, tech


def start(client, headers, jc):
    return client.post(f"/api/job-cards/{jc['id']}/status", json={"status": "WORK_IN_PROGRESS"}, headers=headers)


def quote(client, tech, booking_id, cost):
    res = client.put(f"/api/bookings/{booking_id}/quotation", headers=tech, json={"items": [{"name": "Repair", "type": "parts", "cost": cost}]})
    assert res.status_code == 200, res.text
    return res.json()


def rules(client, admin, **r):
    res = client.put("/api/advance-rules", headers=admin, json={"enabled": True, "quoteThreshold": 10000, "percent": 50, **r})
    assert res.status_code == 200, res.text
    return res.json()


def advance(client, admin, booking_id, amount):
    return client.post(f"/api/bookings/{booking_id}/advance", headers=admin, json={"method": "Cash at Counter", "amount": amount})


def requirement(client, admin, booking_id):
    return client.get(f"/api/bookings/{booking_id}", headers=admin).json()["advanceRequirement"]


def test_small_job_starts_without_advance(client, admin):
    _, jc, tech = checked_in(client, admin)
    assert start(client, tech, jc).status_code == 200


def test_big_quote_needs_half_before_work(client, admin):
    b, jc, tech = checked_in(client, admin)
    q = quote(client, tech, b["id"], 9000)
    assert q["total"] >= 10000
    res = client.post(f"/api/bookings/{b['id']}/quotation/respond", headers=admin, json={"status": "approved"})
    assert res.status_code == 200, res.text
    need = math.ceil(q["total"] * 0.5)
    assert res.json()["advanceNeeded"]["missing"] == need
    assert client.get(f"/api/bookings/{b['id']}", headers=admin).json()["status"] != "WORK_IN_PROGRESS"
    blocked = start(client, tech, jc)
    assert blocked.status_code == 409 and blocked.json()["code"] == "ADVANCE_NEEDED" and blocked.json()["missing"] == need
    assert advance(client, admin, b["id"], need).status_code in (200, 201)
    assert start(client, tech, jc).status_code == 200


def test_advance_up_to_quote_total(client, admin):
    b, jc, tech = checked_in(client, admin)
    q = quote(client, tech, b["id"], 34000)
    client.post(f"/api/bookings/{b['id']}/quotation/respond", headers=admin, json={"status": "approved"})
    assert q["total"] > b["priceBreakdown"]["grandTotal"]
    res = advance(client, admin, b["id"], math.ceil(q["total"] * 0.5))
    assert res.status_code in (200, 201), res.text


def test_customer_with_old_dues_needs_clearing_and_half(client, admin):
    p = phone()
    a = left_on_credit(client, admin, p)
    b, jc, tech = checked_in(client, admin, phone=p)
    req = requirement(client, admin, b["id"])
    assert req["oldDuesTotal"] == a["remainingAmount"] and "owes_money" in req["reasons"]
    assert req["required"] == math.ceil(req["base"] * 0.5)
    assert start(client, tech, jc).status_code == 409
    advance(client, admin, b["id"], req["required"])
    assert start(client, tech, jc).status_code == 409  # old dues still open
    client.post(f"/api/invoices/{a['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    assert start(client, tech, jc).status_code == 200


def test_waived_before_needs_half(client, admin):
    p = phone()
    _, inv = unpaid_invoice(client, admin, phone=p)
    waive(client, admin, inv["id"], 100)
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    b, jc, tech = checked_in(client, admin, phone=p)
    req = requirement(client, admin, b["id"])
    assert "waived_before" in req["reasons"] and req["missing"] > 0
    assert start(client, tech, jc).status_code == 409


def test_driver_advance_counts_for_start(client, admin):
    rules(client, admin, quoteThreshold=0)
    b = new_booking(client, phone=phone())
    driver, rid = driver_trip(client, admin, b["id"], upto="VEHICLE_PICKED_UP")
    need = math.ceil(b["priceBreakdown"]["grandTotal"] * 0.5)
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": need}).status_code == 201
    n = next(_n)
    tech = make_staff(client, admin, f"adv.tech.d{n}@example.com", role="technician", name=f"Adv Tech D{n}")
    tid = next(t["id"] for t in client.get("/api/technicians", headers=admin).json() if t["name"] == f"Adv Tech D{n}")
    jc = client.post(f"/api/bookings/{b['id']}/check-in", json={"technicianId": tid}, headers=admin).json()["jobCard"]
    client.post(f"/api/job-cards/{jc['id']}/status", json={"status": "DIAGNOSIS"}, headers=tech)
    assert start(client, tech, jc).status_code == 200


def test_owner_override_starts_work(client, admin):
    rules(client, admin, quoteThreshold=0)
    b, jc, tech = checked_in(client, admin)
    manager = make_staff(client, admin, f"adv.mgr{next(_n)}@example.com", permissions=["invoices.manage", "bookings.manage"])
    assert client.post(f"/api/bookings/{b['id']}/advance-override", headers=manager, json={"reason": "Trusted"}).status_code == 403
    assert client.post(f"/api/bookings/{b['id']}/advance-override", headers=admin, json={"reason": "Regular fleet customer"}).status_code == 200
    assert start(client, tech, jc).status_code == 200
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(log["action"] == "ADVANCE_OVERRIDE" for log in logs)


def test_resume_after_additional_work_not_gated(client, admin):
    from .test_technician import QC_KEYS

    _, jc, tech = checked_in(client, admin)
    assert start(client, tech, jc).status_code == 200
    rules(client, admin, quoteThreshold=0)  # every job would now need an advance before starting
    assert client.post(f"/api/job-cards/{jc['id']}/status", json={"status": "APPROVAL_PENDING"}, headers=tech).status_code == 200
    assert start(client, tech, jc).status_code == 200
    bad = {k: "PASS" for k in QC_KEYS} | {"brakes": "FAIL"}
    r = client.post(f"/api/job-cards/{jc['id']}/quality-check", headers=tech, json={"inspectorName": "QA", "items": bad})
    assert r.status_code == 200 and r.json()["passed"] is False


def test_rules_off_or_changed(client, admin):
    b, jc, tech = checked_in(client, admin)
    rules(client, admin, quoteThreshold=0, percent=30)
    req = requirement(client, admin, b["id"])
    assert req["required"] == math.ceil(req["base"] * 0.3)
    rules(client, admin, enabled=False)
    assert start(client, tech, jc).status_code == 200
    desk = make_staff(client, admin, f"adv.desk{next(_n)}@example.com", permissions=["bookings.manage"])
    assert client.put("/api/advance-rules", headers=desk, json={"enabled": True, "quoteThreshold": 1, "percent": 1}).status_code == 403
    assert "advance_rules" not in client.get("/api/settings").json()


def test_customer_sees_missing_advance(client, admin, customer):
    rules(client, admin, quoteThreshold=0)
    sid = client.get("/api/services").json()[0]["id"]
    me = client.get("/api/auth/me", headers=customer).json()
    from datetime import date, timedelta
    b = client.post("/api/bookings", headers=customer, json={
        "customerName": me["name"], "customerPhone": me.get("phone") or "+91 90000 22222", "customerEmail": me["email"],
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleRegNumber": f"MH 12 AV {next(_n):04d}", "serviceId": sid,
        "serviceDate": (date.today() + timedelta(days=200 + next(_n))).isoformat(), "serviceTime": "11:30 AM - 01:30 PM"}).json()
    t = client.get(f"/api/bookings/{b['id']}/tracking", headers=customer).json()
    req = t["booking"]["advanceRequirement"]
    assert req["missing"] > 0 and "reasons" not in req


def test_received_and_alias_statuses_count_as_not_started():
    """Review I3: check-in stores VEHICLE_RECEIVED; that (and every alias of a pre-work state) is not started."""
    from app.services.state_machine import work_not_started

    for status in ("VEHICLE_RECEIVED", "RECEIVED", "CHECKED_IN", "BOOKED", "OPEN", "INSPECTING", "DVI", "DIAGNOSING",
                   "QUOTE_SENT", "QUOTED", "booking_confirmed", "CANCELLED"):
        assert work_not_started(status), status
    for status in ("WORK_IN_PROGRESS", "APPROVAL_PENDING", "PARTS_RESERVED", "QUALITY_CHECK", "COMPLETED"):
        assert not work_not_started(status), status


def test_migration_backfill_list_covers_aliases():
    """Review I3: the migration's frozen list matches the app's rule for every known status name."""
    import importlib.util
    from pathlib import Path
    from app.services.state_machine import _ALIASES, work_not_started

    path = Path(__file__).resolve().parents[1] / "alembic" / "versions" / "0008_advance_insurance.py"
    spec = importlib.util.spec_from_file_location("m0008", path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    for name in _ALIASES:
        assert (name in mod.STARTED) != work_not_started(name), name
    assert "PENDING" not in mod.STARTED  # unknown statuses count as not started, as in the app
