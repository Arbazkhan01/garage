"""Credit core: money before the bill, owner-approved credit, delivery gates, Dues list."""
from datetime import date, timedelta
from itertools import count

import pytest

from app.config import get_settings
from app.services import mailer

from .conftest import login
from .test_staff import make_staff

_day = count(90)
_n = count(1)


@pytest.fixture(autouse=True)
def _online_off(monkeypatch):
    monkeypatch.setattr(get_settings(), "online_payments", False)


@pytest.fixture(autouse=True)
def outbox(monkeypatch):
    """Never send real email from tests (the dev .env may have SMTP set)."""
    sent: list[tuple[str, str, str]] = []
    monkeypatch.setattr(mailer, "enabled", lambda: True)
    monkeypatch.setattr(mailer, "send", lambda to, subject, body: sent.append((to, subject, body)) or True)
    return sent


def future(days: int = 7) -> str:
    return (date.today() + timedelta(days=days)).isoformat()


def new_booking(client, name="Credit Customer", phone=None, email=None) -> dict:
    n = next(_n)
    d = next(_day)
    sid = client.get("/api/services").json()[0]["id"]
    res = client.post("/api/bookings", json={
        "customerName": name, "customerPhone": phone or f"+91 97000 {n:05d}", "customerEmail": email or f"credit{n}@example.com",
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleRegNumber": f"MH 12 UD {n:04d}",
        "serviceId": sid, "serviceDate": (date.today() + timedelta(days=d)).isoformat(), "serviceTime": "11:30 AM - 01:30 PM",
    })
    assert res.status_code == 201, res.text
    return res.json()


def make_invoice(client, admin, booking_id: str) -> dict:
    res = client.post(f"/api/invoices/from-booking/{booking_id}", headers=admin)
    assert res.status_code == 201, res.text
    return res.json()


def invoice(client, admin, inv_id: str) -> dict:
    return client.get(f"/api/invoices/{inv_id}", headers=admin).json()


# ------------------------------------------------------------------ Task 1: schema
def test_credit_permission_exists_and_is_owner_only(client, admin):
    data = client.get("/api/admin/permissions", headers=admin).json()
    assert "credit.approve" in {p["key"] for p in data["permissions"]}
    assert all("credit.approve" not in p["permissions"] for p in data["presets"])


def test_payments_carry_booking_id(client, admin):
    b = new_booking(client)
    inv = make_invoice(client, admin, b["id"])
    assert client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": 100}).status_code == 200
    rows = client.get(f"/api/invoices/{inv['id']}/payments", headers=admin).json()
    assert rows and all(r["bookingId"] == b["id"] for r in rows)


# ------------------------------------------------------------------ shared: driver trips
def driver_trip(client, admin, booking_id: str, upto: str = "DRIVER_ASSIGNED") -> tuple[dict, str]:
    """A fresh driver with a trip on the booking, moved forward up to `upto`."""
    n = next(_n)
    driver = make_staff(client, admin, f"ud.driver{n}@example.com", role="driver", name=f"Ud Driver {n}", phone=f"+91 96000 {n:05d}")
    did = client.get("/api/auth/me", headers=driver).json()["id"]
    res = client.post("/api/pickup-drop", headers=admin, json={
        "bookingId": booking_id, "pickupAddress": "Kesnand, Wagholi", "dropAddress": "Kesnand, Wagholi", "date": future(1), "time": "10:00 AM"})
    assert res.status_code == 201, res.text
    rid = res.json()["id"]
    assert client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverUserId": did}).status_code == 200
    flow = ["DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP"]
    for step in flow[: flow.index(upto) + 1] if upto in flow else []:
        assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": step}).status_code == 200
    if upto == "READY_FOR_DROP":
        for step in flow:
            client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": step})
        assert client.post(f"/api/pickup-drop/{rid}/status", headers=admin, json={"status": "READY_FOR_DROP"}).status_code == 200
    return driver, rid


def task(client, driver, rid) -> dict:
    return next(t for t in client.get("/api/driver/tasks", headers=driver).json() if t["id"] == rid)


def pending_rows(client, admin, **match) -> list[dict]:
    rows = client.get("/api/payments", params={"status": "pending"}, headers=admin).json()
    return [r for r in rows if all(r.get(k) == v for k, v in match.items())]


# ------------------------------------------------------------------ Task 2: money before the bill
def test_driver_collects_advance_at_pickup(client, admin):
    b = new_booking(client)
    driver, rid = driver_trip(client, admin, b["id"], upto="VEHICLE_PICKED_UP")
    t = task(client, driver, rid)
    assert t["collectMode"] == "advance" and t["advancePaid"] == 0

    res = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 1000})
    assert res.status_code == 201, res.text
    assert res.json()["advancePaid"] == 1000
    row = pending_rows(client, admin, bookingId=b["id"])[0]
    assert row.get("invoiceId") is None and row["gateway"] == "driver"

    assert client.post(f"/api/payments/{row['id']}/verify", headers=admin).status_code == 200
    inv = make_invoice(client, admin, b["id"])
    assert inv["paidAmount"] == 1000 and inv["remainingAmount"] == inv["total"] - 1000
    assert inv["paymentStatus"] == "partially_paid"


def test_pending_advance_settles_on_verify_after_bill(client, admin):
    b = new_booking(client)
    driver, rid = driver_trip(client, admin, b["id"])
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "UPI", "amount": 500, "reference": "412345670001"})
    inv = make_invoice(client, admin, b["id"])
    assert inv["paidAmount"] == 0  # still pending: not counted yet
    row = pending_rows(client, admin, bookingId=b["id"])[0]
    assert row["invoiceId"] == inv["id"]  # attached when the bill was made
    client.post(f"/api/payments/{row['id']}/verify", headers=admin)
    assert invoice(client, admin, inv["id"])["paidAmount"] == 500


def test_counter_advance_applies_when_bill_made(client, admin):
    b = new_booking(client)
    res = client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json={"method": "Cash at Counter", "amount": 2000})
    assert res.status_code == 201, res.text
    assert res.json()["status"] == "success" and res.json().get("invoiceId") is None
    inv = make_invoice(client, admin, b["id"])
    assert inv["paidAmount"] == 2000


def test_advance_refused_once_invoice_exists(client, admin):
    b = new_booking(client)
    make_invoice(client, admin, b["id"])
    res = client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json={"method": "Cash at Counter", "amount": 100})
    assert res.status_code == 409


def test_advance_cap_is_booking_estimate(client, admin):
    b = new_booking(client)
    estimate = b["priceBreakdown"]["grandTotal"]
    res = client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json={"method": "Cash at Counter", "amount": estimate + 1})
    assert res.status_code == 422


def test_advance_more_than_bill_is_flagged(client, admin):
    b = new_booking(client)
    estimate = b["priceBreakdown"]["grandTotal"]
    client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json={"method": "Cash at Counter", "amount": estimate})
    client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json={"method": "Cash at Counter", "amount": 300})
    inv = make_invoice(client, admin, b["id"])
    assert inv["paymentStatus"] == "paid" and inv["remainingAmount"] == 0
    rows = client.get(f"/api/invoices/{inv['id']}/payments", headers=admin).json()
    assert any("refund" in (r.get("note") or "").lower() for r in rows)
    notes = client.get("/api/notifications", headers=admin).json()
    assert any(inv["invoiceNumber"] in n["message"] and "refund" in n["message"].lower() for n in notes)


def test_queue_lists_prebill_rows(client, admin):
    b = new_booking(client, name="Prebill Queue")
    driver, rid = driver_trip(client, admin, b["id"])
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 700})
    row = pending_rows(client, admin, bookingId=b["id"])[0]
    assert row["customerName"] == "Prebill Queue" and row.get("invoiceNumber") is None and row["collectedBy"].startswith("Ud Driver")


def test_staff_needs_invoices_manage_for_advance(client, admin):
    b = new_booking(client)
    clerk = make_staff(client, admin, f"clerk{next(_n)}@example.com", permissions=("bookings.manage",))
    res = client.post(f"/api/bookings/{b['id']}/advance", headers=clerk, json={"method": "Cash at Counter", "amount": 100})
    assert res.status_code == 403


# ------------------------------------------------------------------ Task 3: due approvals
def unpaid_invoice(client, admin, **kw) -> tuple[dict, dict]:
    b = new_booking(client, **kw)
    return b, make_invoice(client, admin, b["id"])


def ask(client, headers, inv_id, reason="Regular customer, salary on 10th", promise=None):
    return client.post(f"/api/invoices/{inv_id}/due-approval", headers=headers, json={"reason": reason, "promiseDate": promise or future(7)})


def test_counter_request_and_owner_approve(client, admin, outbox):
    desk = make_staff(client, admin, f"desk{next(_n)}@example.com", permissions=("jobcards.manage",))
    b, inv = unpaid_invoice(client, admin, email="vikram@torqx.com")
    res = ask(client, desk, inv["id"])
    assert res.status_code == 201, res.text
    req = res.json()
    assert req["status"] == "pending" and req["amount"] == inv["total"] and req["source"] == "counter"

    owner_notes = client.get("/api/notifications", headers=admin).json()
    assert any(inv["invoiceNumber"] in n["message"] and "credit" in n["title"].lower() for n in owner_notes)
    assert any("credit" in subject.lower() for _, subject, _ in outbox)

    listed = client.get("/api/due-approvals", params={"status": "pending"}, headers=admin).json()
    row = next(r for r in listed if r["id"] == req["id"])
    assert row["invoiceNumber"] == inv["invoiceNumber"] and row["customerName"] == b["customerName"]

    res = client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={"note": "ok"})
    assert res.status_code == 200 and res.json()["status"] == "approved"
    cust = client.get("/api/notifications", headers=login(client, "vikram@torqx.com")).json()
    assert any(inv["invoiceNumber"] in n["message"] and future(7) in n["message"] for n in cust)
    assert invoice(client, admin, inv["id"])["duePromiseDate"] == future(7)


def test_only_credit_approve_can_decide(client, admin):
    boss = make_staff(client, admin, f"mgr{next(_n)}@example.com", permissions=("invoices.manage", "jobcards.manage"))
    _, inv = unpaid_invoice(client, admin)
    req = ask(client, boss, inv["id"]).json()
    assert client.get("/api/due-approvals", headers=boss).status_code == 403
    assert client.post(f"/api/due-approvals/{req['id']}/approve", headers=boss, json={}).status_code == 403
    assert client.post(f"/api/due-approvals/{req['id']}/reject", headers=boss, json={"reason": "no"}).status_code == 403
    nobody = make_staff(client, admin, f"none{next(_n)}@example.com", permissions=("reviews.manage",))
    assert ask(client, nobody, inv["id"]).status_code == 403


def test_reject_and_one_pending_at_a_time(client, admin):
    _, inv = unpaid_invoice(client, admin)
    req = ask(client, admin, inv["id"]).json()
    assert ask(client, admin, inv["id"]).status_code == 409  # one pending per invoice
    res = client.post(f"/api/due-approvals/{req['id']}/reject", headers=admin, json={"reason": "Pay first"})
    assert res.status_code == 200 and res.json()["status"] == "rejected" and res.json()["decisionNote"] == "Pay first"
    assert client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={}).status_code == 409
    assert "duePromiseDate" not in invoice(client, admin, inv["id"])
    assert ask(client, admin, inv["id"]).status_code == 201  # may ask again after a rejection


def test_request_refused_when_nothing_due(client, admin):
    _, inv = unpaid_invoice(client, admin)
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    assert ask(client, admin, inv["id"]).status_code == 409


def test_promise_date_validation(client, admin):
    _, inv = unpaid_invoice(client, admin)
    yesterday = (date.today() - timedelta(days=1)).isoformat()
    assert ask(client, admin, inv["id"], promise=yesterday).status_code == 422
    assert ask(client, admin, inv["id"], promise="15-12-2026").status_code == 422
    assert ask(client, admin, inv["id"], reason="  ").status_code == 422
    assert ask(client, admin, inv["id"], promise=date.today().isoformat()).status_code == 201


# ------------------------------------------------------------------ Task 4: delivery gates
def ready_job(client, admin, **kw) -> tuple[dict, dict, dict]:
    """A job through QC (invoice made, car ready for delivery). Returns (booking, job card, invoice)."""
    from .test_technician import QC_KEYS

    n = next(_n)
    tech = make_staff(client, admin, f"ud.tech{n}@example.com", role="technician", name=f"Ud Tech {n}")
    tid = next(t["id"] for t in client.get("/api/technicians", headers=admin).json() if t["name"] == f"Ud Tech {n}")
    b = new_booking(client, **kw)
    jc = client.post(f"/api/bookings/{b['id']}/check-in", json={"technicianId": tid}, headers=admin).json()["jobCard"]
    if not client.get(f"/api/bookings/{b['id']}", headers=admin).json()["advanceRequirement"]["canStart"]:
        # Part 3: a customer with old dues can't start work without clearing them; these Part 2 tests are about the
        # car that the owner let in anyway (override), whose old dues are then collected at handover.
        client.post(f"/api/bookings/{b['id']}/advance-override", headers=admin, json={"reason": "Old dues collected at handover"})
    for step in ("DIAGNOSIS", "WORK_IN_PROGRESS"):
        assert client.post(f"/api/job-cards/{jc['id']}/status", json={"status": step}, headers=tech).status_code == 200
    r = client.post(f"/api/job-cards/{jc['id']}/quality-check", headers=tech, json={"inspectorName": "QA", "items": {k: "PASS" for k in QC_KEYS}})
    assert r.json()["passed"] is True, r.text
    return b, jc, r.json()["invoice"]


def deliver(client, headers, jc_id, **body):
    return client.post(f"/api/job-cards/{jc_id}/deliver", headers=headers, json={"deliveryType": "workshop_pickup", **body})


def test_deliver_full_payment_ok(client, admin):
    _, jc, inv = ready_job(client, admin)
    res = deliver(client, admin, jc["id"], payment={"method": "Cash at Counter", "amount": inv["total"]})
    assert res.status_code == 200, res.text
    assert invoice(client, admin, inv["id"])["paymentStatus"] == "paid"


def test_deliver_unpaid_blocked_and_bill_stays_unpaid(client, admin):
    _, jc, inv = ready_job(client, admin)
    res = deliver(client, admin, jc["id"])
    assert res.status_code == 409
    assert res.json()["code"] == "DUE_NEEDS_APPROVAL" and res.json()["uncovered"] == inv["total"]
    after = invoice(client, admin, inv["id"])
    assert after["paymentStatus"] == "pending" and after.get("paidAmount", 0) == 0
    assert client.get(f"/api/job-cards/{jc['id']}", headers=admin).json()["jobStatus"] == "READY_FOR_DELIVERY"


def test_partial_plus_approval_then_deliver(client, admin):
    desk = make_staff(client, admin, f"desk{next(_n)}@example.com", permissions=("jobcards.manage",))
    _, jc, inv = ready_job(client, admin)
    res = deliver(client, desk, jc["id"], payment={"method": "Cash at Counter", "amount": 1000})
    assert res.status_code == 409 and res.json()["uncovered"] == inv["total"] - 1000
    assert invoice(client, admin, inv["id"])["paidAmount"] == 1000  # what was received is kept
    req = ask(client, desk, inv["id"]).json()
    assert req["amount"] == inv["total"] - 1000
    client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={})
    res = deliver(client, desk, jc["id"])
    assert res.status_code == 200, res.text
    after = invoice(client, admin, inv["id"])
    assert after["remainingAmount"] == inv["total"] - 1000 and after["paymentStatus"] == "partially_paid"


def test_staff_cannot_send_approveDue(client, admin):
    desk = make_staff(client, admin, f"desk{next(_n)}@example.com", permissions=("jobcards.manage",))
    _, jc, _inv = ready_job(client, admin)
    res = deliver(client, desk, jc["id"], approveDue={"reason": "I say so", "promiseDate": future(3)})
    assert res.status_code == 403


def test_owner_inline_approve_and_deliver(client, admin):
    _, jc, inv = ready_job(client, admin)
    res = deliver(client, admin, jc["id"], payment={"method": "UPI", "amount": 500},
                  approveDue={"reason": "Fleet account", "promiseDate": future(10)})
    assert res.status_code == 200, res.text
    approvals = client.get("/api/due-approvals", params={"status": "approved"}, headers=admin).json()
    assert any(a["invoiceId"] == inv["id"] and a["amount"] == inv["total"] - 500 for a in approvals)


def test_deliver_twice_records_payment_once(client, admin):
    _, jc, inv = ready_job(client, admin)
    pay = {"method": "Cash at Counter", "amount": inv["total"]}
    assert deliver(client, admin, jc["id"], payment=pay).status_code == 200
    assert deliver(client, admin, jc["id"], payment=pay).status_code == 409  # already completed
    rows = client.get(f"/api/invoices/{inv['id']}/payments", headers=admin).json()
    assert sum(r["amount"] for r in rows if r["status"] == "success") == inv["total"]


def test_full_payment_cancels_pending_request(client, admin):
    _, jc, inv = ready_job(client, admin)
    req = ask(client, admin, inv["id"]).json()
    assert deliver(client, admin, jc["id"], payment={"method": "Cash at Counter", "amount": inv["total"]}).status_code == 200
    pending = client.get("/api/due-approvals", params={"status": "pending"}, headers=admin).json()
    assert req["id"] not in {a["id"] for a in pending}


def test_bill_grows_after_approval_needs_new_one(client, admin):
    """The approval covered what was uncovered then; if the driver's money is rejected later, more is owed."""
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 1000})
    req = client.post(f"/api/driver/tasks/{rid}/due-approval", headers=driver, json={"reason": "Pays rest later", "promiseDate": future(5)})
    req = req.json()["dueApproval"] if req.status_code == 200 else ask(client, admin, inv["id"]).json()
    client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={})
    row = pending_rows(client, admin, invoiceId=inv["id"])[0]
    client.post(f"/api/payments/{row['id']}/reject", headers=admin, json={"reason": "Cash not handed in"})
    res = client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"})
    assert res.status_code == 409 and res.json()["uncovered"] == inv["total"]


def test_driver_and_staff_drop_are_gated(client, admin):
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    res = client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"})
    assert res.status_code == 409 and res.json()["code"] == "DUE_NEEDS_APPROVAL"
    res = client.post(f"/api/pickup-drop/{rid}/status", headers=admin, json={"status": "DELIVERED"})
    assert res.status_code == 409 and res.json()["code"] == "DUE_NEEDS_APPROVAL"
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"}).status_code == 200


def test_drop_without_invoice_refused(client, admin):
    b = new_booking(client)
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    res = client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"})
    assert res.status_code == 409 and "bill" in res.json()["detail"].lower()


def test_prebill_driver_money_counts_at_drop(client, admin):
    b = new_booking(client)
    driver, rid = driver_trip(client, admin, b["id"])
    estimate = b["priceBreakdown"]["grandTotal"]
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": estimate})
    inv = make_invoice(client, admin, b["id"])
    for step in ("DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP"):
        client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": step})
    client.post(f"/api/pickup-drop/{rid}/status", headers=admin, json={"status": "READY_FOR_DROP"})
    if inv["total"] > estimate:  # GST rounding can make the bill a rupee more than the booking estimate
        client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": inv["total"] - estimate})
    res = client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"})
    assert res.status_code == 200, res.text  # the advance in the driver's hand covers the bill


# ------------------------------------------------------------------ Task 5: driver asks the owner
def test_driver_requests_credit_and_waits(client, admin, outbox):
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    t = task(client, driver, rid)
    assert t["uncovered"] == inv["total"] and t["dueApproval"] is None

    res = client.post(f"/api/driver/tasks/{rid}/due-approval", headers=driver, json={"reason": "Customer short on cash", "promiseDate": future(3)})
    assert res.status_code == 200, res.text
    t = res.json()
    assert t["dueApproval"]["status"] == "pending" and t["dueApproval"]["requestedAt"]
    assert any("credit" in subject.lower() for _, subject, _ in outbox)
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"}).status_code == 409

    row = next(a for a in client.get("/api/due-approvals", params={"status": "pending"}, headers=admin).json() if a["invoiceId"] == inv["id"])
    assert row["source"] == "driver" and row["pickupRequestId"] == rid
    client.post(f"/api/due-approvals/{row['id']}/approve", headers=admin, json={})
    assert task(client, driver, rid)["dueApproval"]["status"] == "approved"
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"}).status_code == 200


def test_driver_sees_rejection_note(client, admin):
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    client.post(f"/api/driver/tasks/{rid}/due-approval", headers=driver, json={"reason": "Will pay Monday", "promiseDate": future(3)})
    row = next(a for a in client.get("/api/due-approvals", params={"status": "pending"}, headers=admin).json() if a["invoiceId"] == inv["id"])
    client.post(f"/api/due-approvals/{row['id']}/reject", headers=admin, json={"reason": "Bring the car back"})
    t = task(client, driver, rid)
    assert t["dueApproval"]["status"] == "rejected" and t["dueApproval"]["decisionNote"] == "Bring the car back"


def test_driver_credit_only_on_drop_leg(client, admin):
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="VEHICLE_PICKED_UP")
    res = client.post(f"/api/driver/tasks/{rid}/due-approval", headers=driver, json={"reason": "x", "promiseDate": future(3)})
    assert res.status_code == 409


def test_driver_task_has_owner_phone(client, admin):
    b, _ = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"])
    phone = task(client, driver, rid)["ownerPhone"]
    assert phone and any(ch.isdigit() for ch in phone)


# ------------------------------------------------------------------ Task 6: Dues list, booking badge, overdue alert
def credit_on(client, admin, promise=None, **kw) -> tuple[dict, dict]:
    """An invoice with ₹500 paid and the rest on approved credit."""
    b, inv = unpaid_invoice(client, admin, **kw)
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": 500})
    req = ask(client, admin, inv["id"], promise=promise).json()
    client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={})
    return b, invoice(client, admin, inv["id"])


def dues_row(client, admin, phone: str) -> dict | None:
    digits = "".join(ch for ch in phone if ch.isdigit())[-10:]
    return next((c for c in client.get("/api/dues", headers=admin).json() if c["customerKey"] == digits), None)


def test_dues_lists_only_approved_open_dues(client, admin):
    b, inv = credit_on(client, admin, name="Dues One", phone="+91 95555 00001")
    _, other = unpaid_invoice(client, admin, phone="+91 95555 00002")  # owing but no credit: not in the Dues list
    row = dues_row(client, admin, b["customerPhone"])
    assert row["customerName"] == "Dues One" and row["totalDue"] == inv["remainingAmount"] and row["overdue"] is False
    line = row["invoices"][0]
    assert line["invoiceNumber"] == inv["invoiceNumber"] and line["paid"] == 500 and line["promiseDate"] == future(7)
    assert line["approvedBy"] and line["daysSinceApproval"] == 0
    assert dues_row(client, admin, "+91 95555 00002") is None


def test_dues_clears_after_payment(client, admin):
    b, inv = credit_on(client, admin, phone="+91 95555 00003")
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "UPI", "amount": inv["remainingAmount"]})
    assert dues_row(client, admin, b["customerPhone"]) is None


def test_dues_group_phone_formats(client, admin):
    credit_on(client, admin, phone="+91 95555 00004")
    credit_on(client, admin, phone="9555500004")
    row = dues_row(client, admin, "9555500004")
    assert len(row["invoices"]) == 2


def test_booking_rows_show_customer_due(client, admin):
    _, inv = credit_on(client, admin, phone="+91 95555 00005")
    nb = new_booking(client, phone="95555 00005")
    clean = new_booking(client)
    rows = client.get("/api/bookings", headers=admin).json()
    assert next(r for r in rows if r["id"] == nb["id"])["customerDue"] == inv["remainingAmount"]
    assert next(r for r in rows if r["id"] == clean["id"])["customerDue"] == 0
    assert client.get("/api/dues", headers=login(client, "vikram@torqx.com")).status_code == 403


def test_booking_shows_advance_paid(client, admin):
    b = new_booking(client)
    client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json={"method": "Cash at Counter", "amount": 800})
    assert client.get(f"/api/bookings/{b['id']}", headers=admin).json()["advancePaid"] == 800
    assert next(r for r in client.get("/api/bookings", headers=admin).json() if r["id"] == b["id"])["advancePaid"] == 800


def test_overdue_customer_booking_alerts_staff(client, admin):
    from app.database import SessionLocal
    from app.models import DueApproval

    b, inv = credit_on(client, admin, name="Late Payer", phone="+91 95555 00006")
    with SessionLocal() as db:  # promise passed: make it yesterday
        for a in db.query(DueApproval).filter(DueApproval.invoice_id == inv["id"]):
            a.promise_date = (date.today() - timedelta(days=1)).isoformat()
        db.commit()
    assert dues_row(client, admin, b["customerPhone"])["overdue"] is True
    new_booking(client, name="Late Payer", phone="9555500006")
    notes = client.get("/api/notifications", headers=admin).json()
    assert any("Late Payer" in n["message"] and "overdue" in n["message"].lower() for n in notes)


# ------------------------------------------------------------------ Task 8 (backend part): requester polls their request
def test_requester_can_poll_own_request(client, admin):
    desk = make_staff(client, admin, f"desk{next(_n)}@example.com", permissions=("jobcards.manage",))
    other = make_staff(client, admin, f"desk{next(_n)}@example.com", permissions=("jobcards.manage",))
    _, inv = unpaid_invoice(client, admin)
    req = ask(client, desk, inv["id"]).json()
    res = client.get(f"/api/due-approvals/{req['id']}", headers=desk)
    assert res.status_code == 200 and res.json()["status"] == "pending"
    assert client.get(f"/api/due-approvals/{req['id']}", headers=other).status_code == 404
    client.post(f"/api/due-approvals/{req['id']}/reject", headers=admin, json={"reason": "Pay first"})
    got = client.get(f"/api/due-approvals/{req['id']}", headers=desk).json()
    assert got["status"] == "rejected" and got["decisionNote"] == "Pay first"
    assert client.get(f"/api/due-approvals/{req['id']}", headers=admin).status_code == 200


# ------------------------------------------------------------------ final review fixes
def test_deliver_retry_with_same_transaction_id_records_once(client, admin):
    """Review #1: a lost 409 and a retry of the same handover must not record the money twice."""
    _, jc, inv = ready_job(client, admin)
    pay = {"method": "Cash at Counter", "amount": 500, "transactionId": "HANDOVER-retry-1"}
    assert deliver(client, admin, jc["id"], payment=pay).status_code == 409
    assert deliver(client, admin, jc["id"], payment=pay).status_code == 409
    assert invoice(client, admin, inv["id"])["paidAmount"] == 500


def test_second_driver_advance_refused_while_first_pending(client, admin):
    """Review #2: a double tap on 'Advance collected' must not create two pending advances."""
    b = new_booking(client)
    driver, rid = driver_trip(client, admin, b["id"], upto="VEHICLE_PICKED_UP")
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 500}).status_code == 201
    res = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 500})
    assert res.status_code == 409, res.text
    assert len(pending_rows(client, admin, bookingId=b["id"])) == 1


def test_counter_advance_retry_same_transaction_id_records_once(client, admin):
    """Review #2: the same counter advance sent twice (double click / retry) is recorded once."""
    b = new_booking(client)
    body = {"method": "Cash at Counter", "amount": 500, "transactionId": "ADV-retry-1"}
    assert client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json=body).status_code in (200, 201)
    assert client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json=body).status_code in (200, 201)
    assert client.get(f"/api/bookings/{b['id']}", headers=admin).json()["advancePaid"] == 500


def test_counter_can_read_latest_due_approval(client, admin):
    """Review #3: the handover dialog restores a request after being closed and reopened."""
    desk = make_staff(client, admin, f"desk.latest{next(_n)}@example.com", permissions=["jobcards.manage"])
    _, _, inv = ready_job(client, admin)
    res = client.get(f"/api/invoices/{inv['id']}/due-approval", headers=desk)
    assert res.status_code == 200 and res.json() is None
    made = client.post(f"/api/invoices/{inv['id']}/due-approval", headers=desk, json={"reason": "Salary day", "promiseDate": future()}).json()
    got = client.get(f"/api/invoices/{inv['id']}/due-approval", headers=desk).json()
    assert got["id"] == made["id"] and got["status"] == "pending"


def test_invoice_payment_cancels_pending_request(client, admin):
    """Review #4: paying through Record payment (not deliver) clears the owner's waiting request."""
    _, _, inv = ready_job(client, admin)
    req = client.post(f"/api/invoices/{inv['id']}/due-approval", headers=admin, json={"reason": "Short", "promiseDate": future()}).json()
    assert client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"}).status_code == 200
    pending = client.get("/api/due-approvals", params={"status": "pending"}, headers=admin).json()
    assert all(a["id"] != req["id"] for a in pending)
    assert client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={}).status_code == 409


def test_rejected_driver_money_after_delivery_shows_in_dues(client, admin):
    """Review #5: the car left on driver money that the office then rejects: the debt must be visible."""
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": inv["total"]})
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"}).status_code == 200
    row = pending_rows(client, admin, invoiceId=inv["id"])[0]
    assert client.post(f"/api/payments/{row['id']}/reject", headers=admin, json={"reason": "Cash not handed in"}).status_code == 200
    dues = client.get("/api/dues", headers=admin).json()
    owed = [i for c in dues for i in c["invoices"] if i["invoiceId"] == inv["id"]]
    assert owed and owed[0]["remaining"] == inv["total"]


def test_pending_advance_does_not_block_drop_collection(client, admin):
    """Review #6: an unverified pickup advance must not stop the driver recording the rest at the drop."""
    b = new_booking(client)
    driver, rid = driver_trip(client, admin, b["id"])
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 500})
    inv = make_invoice(client, admin, b["id"])
    for step in ("DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP"):
        client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": step})
    client.post(f"/api/pickup-drop/{rid}/status", headers=admin, json={"status": "READY_FOR_DROP"})
    assert task(client, driver, rid)["collectionPending"] is False
    res = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": inv["total"] - 500})
    assert res.status_code == 201, res.text
    for row in pending_rows(client, admin, bookingId=b["id"]):
        assert client.post(f"/api/payments/{row['id']}/verify", headers=admin).status_code == 200
    assert invoice(client, admin, inv["id"])["paymentStatus"] == "paid"


def test_verify_advance_larger_than_balance_flags_refund(client, admin):
    """Review #6: cash really received at pickup can be confirmed even if the bill was paid another way."""
    b = new_booking(client)
    driver, rid = driver_trip(client, admin, b["id"], upto="VEHICLE_PICKED_UP")
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 500})
    inv = make_invoice(client, admin, b["id"])
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    row = pending_rows(client, admin, bookingId=b["id"])[0]
    res = client.post(f"/api/payments/{row['id']}/verify", headers=admin)
    assert res.status_code == 200, res.text
    paid = client.get(f"/api/invoices/{inv['id']}/payments", headers=admin).json()
    assert any("refund" in (p.get("note") or "").lower() for p in paid)
    assert invoice(client, admin, inv["id"])["paidAmount"] == inv["total"]


# ------------------------------------------------------------------ Part 2, Task 2: IST dates
def _at_ist(monkeypatch, y, mo, d, h=1):
    from datetime import datetime as _dt
    from app.services import common
    monkeypatch.setattr(common, "ist_now", lambda: _dt(y, mo, d, h, 0, tzinfo=common.IST))


def test_stage_uses_ist_date(client, admin, monkeypatch):
    """01:00 IST on 5 Dec is still 4 Dec in UTC: the promise check must use the IST date."""
    _at_ist(monkeypatch, 2026, 12, 5)
    _, inv = unpaid_invoice(client, admin)
    assert ask(client, admin, inv["id"], promise="2026-12-04").status_code == 422
    assert ask(client, admin, inv["id"], promise="2026-12-05").status_code == 201


def test_overdue_uses_ist_date(client, admin, monkeypatch):
    _at_ist(monkeypatch, 2026, 12, 4, 10)
    b, inv = credit_on(client, admin, promise="2026-12-04", phone="+91 95555 00041")
    _at_ist(monkeypatch, 2026, 12, 5, 1)
    assert dues_row(client, admin, b["customerPhone"])["overdue"] is True


# ------------------------------------------------------------------ Part 2, Task 3: settlement waivers
def waive(client, headers, inv_id, amount, reason="Settled at handover", **extra):
    return client.post(f"/api/invoices/{inv_id}/waive", headers=headers, json={"amount": amount, "reason": reason, **extra})


def test_waive_part_keeps_cash_true(client, admin):
    _, inv = unpaid_invoice(client, admin)
    t = inv["total"]
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": t - 303})
    res = waive(client, admin, inv["id"], 303)
    assert res.status_code == 200, res.text
    got = invoice(client, admin, inv["id"])
    assert got["paidAmount"] == t - 303 and got["waivedAmount"] == 303
    assert got["remainingAmount"] == 0 and got["paymentStatus"] == "settled"
    rows = client.get(f"/api/invoices/{inv['id']}/payments", headers=admin).json()
    assert all(r["amount"] != 303 for r in rows) and sum(r["amount"] for r in rows) == t - 303


def test_only_credit_approve_can_waive(client, admin, customer):
    manager = make_staff(client, admin, f"mgr.waive{next(_n)}@example.com", permissions=["invoices.manage", "invoices.view"])
    _, inv = unpaid_invoice(client, admin)
    assert waive(client, manager, inv["id"], 100).status_code == 403
    assert waive(client, customer, inv["id"], 100).status_code == 403


def test_waive_cap_excludes_pending_money(client, admin):
    b, inv = unpaid_invoice(client, admin)
    t = inv["total"]
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 500}).status_code == 201
    assert waive(client, admin, inv["id"], t - 499).status_code == 422
    assert waive(client, admin, inv["id"], t - 500).status_code == 200
    row = pending_rows(client, admin, invoiceId=inv["id"])[0]
    assert client.post(f"/api/payments/{row['id']}/verify", headers=admin).status_code == 200
    assert invoice(client, admin, inv["id"])["paymentStatus"] == "settled"


def test_waive_requires_reason(client, admin):
    _, inv = unpaid_invoice(client, admin)
    assert waive(client, admin, inv["id"], 100, reason="   ").status_code == 422


def test_waive_same_request_id_once(client, admin):
    _, inv = unpaid_invoice(client, admin)
    assert waive(client, admin, inv["id"], 100, requestId="W-1").status_code == 200
    assert waive(client, admin, inv["id"], 100, requestId="W-1").status_code == 200
    got = invoice(client, admin, inv["id"])
    assert got["waivedAmount"] == 100 and len(got["waivers"]) == 1


def test_waive_lets_car_go(client, admin):
    _, jc, inv = ready_job(client, admin)
    assert waive(client, admin, inv["id"], inv["total"]).status_code == 200
    assert deliver(client, admin, jc["id"]).status_code == 200


def test_waive_cancels_pending_request(client, admin):
    _, _, inv = ready_job(client, admin)
    req = ask(client, admin, inv["id"]).json()
    waive(client, admin, inv["id"], inv["total"])
    pending = client.get("/api/due-approvals", params={"status": "pending"}, headers=admin).json()
    assert all(a["id"] != req["id"] for a in pending)


def test_waive_notifies_customer(client, admin, outbox):
    _, inv = unpaid_invoice(client, admin)
    waive(client, admin, inv["id"], 100)
    waive(client, admin, inv["id"], inv["total"] - 100)
    to_customer = [body for to, _, body in outbox if to == inv["customerEmail"]]
    assert any("is still due" in body for body in to_customer)
    assert any("settled" in body for body in to_customer)


def test_undo_waiver_before_car_left(client, admin):
    _, inv = unpaid_invoice(client, admin)
    w = waive(client, admin, inv["id"], 300).json()["waivers"][0]
    res = client.post(f"/api/invoices/{inv['id']}/waivers/{w['id']}/undo", headers=admin)
    assert res.status_code == 200, res.text
    got = invoice(client, admin, inv["id"])
    assert got["remainingAmount"] == inv["total"] and got["waivedAmount"] == 0 and got["paymentStatus"] == "pending"
    assert got["waivers"][0]["undoneAt"]


def test_undo_after_car_left_creates_credit(client, admin):
    from datetime import timedelta
    from app.services import common

    _, jc, inv = ready_job(client, admin)
    w = waive(client, admin, inv["id"], inv["total"]).json()["waivers"][0]
    assert deliver(client, admin, jc["id"]).status_code == 200
    assert client.post(f"/api/invoices/{inv['id']}/waivers/{w['id']}/undo", headers=admin).status_code == 200
    owed = [i for c in client.get("/api/dues", headers=admin).json() for i in c["invoices"] if i["invoiceId"] == inv["id"]]
    assert owed and owed[0]["remaining"] == inv["total"]
    assert owed[0]["promiseDate"] == (common.ist_today() + timedelta(days=7)).isoformat()
    approved = client.get("/api/due-approvals", params={"status": "approved"}, headers=admin).json()
    assert any(a["invoiceId"] == inv["id"] and a["source"] == "waiver_undone" for a in approved)


# ------------------------------------------------------------------ Part 2, Task 4: past dues at handover
def left_on_credit(client, admin, phone: str) -> dict:
    """Bill A of a customer: ₹500 paid, the rest on approved credit, car delivered. Returns the fresh invoice."""
    _, jc, inv = ready_job(client, admin, phone=phone)
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": 500})
    req = ask(client, admin, inv["id"]).json()
    client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={})
    assert deliver(client, admin, jc["id"]).status_code == 200
    return invoice(client, admin, inv["id"])


def test_old_dues_block_next_handover(client, admin):
    a = left_on_credit(client, admin, "+91 93333 00001")
    _, jc, b = ready_job(client, admin, phone="+91 93333 00001")
    client.post(f"/api/invoices/{b['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    res = deliver(client, admin, jc["id"])
    assert res.status_code == 409, res.text
    body = res.json()
    assert body["code"] == "DUE_NEEDS_APPROVAL" and body["totalOwed"] == a["remainingAmount"]
    assert body["pastDues"][0]["invoiceId"] == a["id"]


def test_paying_old_dues_at_handover_releases_car(client, admin):
    a = left_on_credit(client, admin, "+91 93333 00002")
    _, jc, b = ready_job(client, admin, phone="+91 93333 00002")
    pay = {"method": "Cash at Counter", "amount": a["remainingAmount"] + b["total"], "transactionId": "HANDOVER-past-1"}
    assert deliver(client, admin, jc["id"], payment=pay).status_code == 200
    assert invoice(client, admin, a["id"])["paymentStatus"] == "paid"
    assert invoice(client, admin, b["id"])["paymentStatus"] == "paid"


def test_fresh_approval_must_cover_old_dues(client, admin):
    a = left_on_credit(client, admin, "+91 93333 00003")
    _, jc, b = ready_job(client, admin, phone="+91 93333 00003")
    req = ask(client, admin, b["id"]).json()
    assert req["amount"] == a["remainingAmount"] + b["total"]
    client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={})
    assert deliver(client, admin, jc["id"]).status_code == 200


def test_cars_still_in_garage_are_not_past_dues(client, admin):
    _, jc1, b1 = ready_job(client, admin, phone="+91 93333 00004")
    _, jc2, b2 = ready_job(client, admin, phone="+91 93333 00004")
    for b in (b1, b2):
        req = ask(client, admin, b["id"]).json()
        assert req["amount"] == b["total"]
        client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={})
    assert deliver(client, admin, jc1["id"]).status_code == 200
    # b1's car has now left on credit, so it is old dues for b2: b2's own approval no longer covers the total.
    res = deliver(client, admin, jc2["id"])
    assert res.status_code == 409 and res.json()["pastDues"][0]["invoiceId"] == b1["id"]


def test_past_dues_match_phone_formats(client, admin):
    a = left_on_credit(client, admin, "+91 98221 44556")
    _, jc, b = ready_job(client, admin, phone="9822144556")
    client.post(f"/api/invoices/{b['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    res = deliver(client, admin, jc["id"])
    assert res.status_code == 409 and res.json()["pastDues"][0]["invoiceId"] == a["id"]


def test_driver_collect_allocates_oldest_first(client, admin):
    a = left_on_credit(client, admin, "+91 93333 00006")
    bk, b = unpaid_invoice(client, admin, phone="+91 93333 00006")
    driver, rid = driver_trip(client, admin, bk["id"], upto="READY_FOR_DROP")
    t = task(client, driver, rid)
    assert t["totalOwed"] == a["remainingAmount"] + b["total"] and t["pastDues"][0]["invoiceId"] == a["id"]
    res = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver,
                      json={"method": "Cash", "amount": a["remainingAmount"] + b["total"]})
    assert res.status_code == 201, res.text
    assert [r["amount"] for r in pending_rows(client, admin, invoiceId=a["id"])] == [a["remainingAmount"]]
    assert [r["amount"] for r in pending_rows(client, admin, invoiceId=b["id"])] == [b["total"]]
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"}).status_code == 200


def test_approval_list_shows_customer_open_dues(client, admin):
    a = left_on_credit(client, admin, "+91 93333 00007")
    _, _, b = ready_job(client, admin, phone="+91 93333 00007")
    req = ask(client, admin, b["id"]).json()
    row = next(x for x in client.get("/api/due-approvals", params={"status": "pending"}, headers=admin).json() if x["id"] == req["id"])
    assert row["customerOpenDues"]["total"] == a["remainingAmount"]


# ------------------------------------------------------------------ Part 2, Task 5: booking warnings
def test_booking_row_shows_waived_before(client, admin, customer):
    _, inv = unpaid_invoice(client, admin, phone="+91 92222 00001")
    waive(client, admin, inv["id"], 303)
    nb = new_booking(client, phone="9222200001")
    rows = client.get("/api/bookings", headers=admin).json()
    assert next(r for r in rows if r["id"] == nb["id"])["customerWaived"] == 303
    assert all("customerWaived" not in r for r in client.get("/api/bookings", headers=customer).json())


def test_booking_alert_for_any_open_dues(client, admin):
    credit_on(client, admin, name="Not Late Yet", phone="+91 92222 00002", promise=future(10))
    new_booking(client, name="Not Late Yet", phone="9222200002")
    notes = client.get("/api/notifications", headers=admin).json()
    assert any("Not Late Yet" in n["message"] and "owes" in n["message"] for n in notes)


def test_handover_status_shows_old_dues_before_payment(client, admin):
    """Task 9: the counter dialog shows old dues before any money is taken."""
    desk = make_staff(client, admin, f"desk.status{next(_n)}@example.com", permissions=["jobcards.manage"])
    a = left_on_credit(client, admin, "+91 93333 00008")
    _, _, b = ready_job(client, admin, phone="+91 93333 00008")
    res = client.get(f"/api/invoices/{b['id']}/handover-status", headers=desk)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["uncovered"] == b["total"] and body["totalOwed"] == a["remainingAmount"] + b["total"]
    assert body["pastDues"][0]["invoiceId"] == a["id"] and body["latestApproval"] is None


# ------------------------------------------------------------------ Part 2 final review fixes
def test_owner_can_approve_when_only_old_dues_remain(client, admin):
    """Review #1: bill B paid, old bill A owed: the owner's approval must go through and release B."""
    a = left_on_credit(client, admin, "+91 93333 00011")
    _, jc, b = ready_job(client, admin, phone="+91 93333 00011")
    client.post(f"/api/invoices/{b['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    req = ask(client, admin, b["id"]).json()
    assert req["amount"] == a["remainingAmount"]
    assert client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={}).status_code == 200
    assert deliver(client, admin, jc["id"]).status_code == 200


def _drop_with_old_dues(client, admin, phone):
    a = left_on_credit(client, admin, phone)
    bk, b = unpaid_invoice(client, admin, phone=phone)
    driver, rid = driver_trip(client, admin, bk["id"], upto="READY_FOR_DROP")
    return a, b, driver, rid


def test_driver_upi_reference_kept_unchanged(client, admin):
    """Review #2: the bank UTR on the row staff verify is exactly what the driver typed."""
    a, b, driver, rid = _drop_with_old_dues(client, admin, "+91 93333 00012")
    res = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={
        "method": "UPI", "amount": a["remainingAmount"] + b["total"], "reference": "512345678901", "requestId": "COL-1"})
    assert res.status_code == 201, res.text
    rows = pending_rows(client, admin, invoiceId=a["id"]) + pending_rows(client, admin, invoiceId=b["id"])
    assert [r.get("utr") for r in rows].count("512345678901") == 1
    assert all((r.get("utr") or "512345678901") == "512345678901" for r in rows)


def test_reused_upi_reference_refused(client, admin):
    """Review #3: the same UTR on another bill is refused, not silently 'recorded'."""
    _, b1 = unpaid_invoice(client, admin)
    bk2, b2 = unpaid_invoice(client, admin)
    bk1 = next(x for x in client.get("/api/bookings", headers=admin).json() if x["id"] == b1["bookingId"])
    d1, r1 = driver_trip(client, admin, bk1["id"], upto="READY_FOR_DROP")
    d2, r2 = driver_trip(client, admin, bk2["id"], upto="READY_FOR_DROP")
    body = {"method": "UPI", "amount": 100, "reference": "599999999999"}
    assert client.post(f"/api/driver/tasks/{r1}/collect", headers=d1, json={**body, "requestId": "A"}).status_code == 201
    assert client.post(f"/api/driver/tasks/{r2}/collect", headers=d2, json={**body, "requestId": "B"}).status_code == 409


def test_driver_cash_retry_not_recorded_twice(client, admin):
    """Review #4: a repeated cash collection that only covers old dues must not land on this bill."""
    a, b, driver, rid = _drop_with_old_dues(client, admin, "+91 93333 00014")
    body = {"method": "Cash", "amount": a["remainingAmount"]}
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json=body).status_code == 201
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json=body).status_code == 409
    assert pending_rows(client, admin, invoiceId=b["id"]) == []


def test_driver_retry_with_same_request_id_is_safe(client, admin):
    a, b, driver, rid = _drop_with_old_dues(client, admin, "+91 93333 00015")
    body = {"method": "Cash", "amount": a["remainingAmount"] + b["total"], "requestId": "COL-retry"}
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json=body).status_code == 201
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json=body).status_code == 201
    assert len(pending_rows(client, admin, invoiceId=a["id"])) == 1 and len(pending_rows(client, admin, invoiceId=b["id"])) == 1


def test_stale_razorpay_order_does_not_block_handover(client, admin):
    """Review #5: an abandoned checkout must not make the counter's full payment 'more than owed'."""
    from datetime import datetime, timedelta
    from app.database import SessionLocal
    from app.models import Payment

    _, jc, inv = ready_job(client, admin)
    with SessionLocal() as db:
        db.add(Payment(id=f"pay-stale-{next(_n)}", invoice_id=inv["id"], booking_id=inv["bookingId"], amount=inv["total"],
                       method="Razorpay", transaction_id=f"order_stale_{next(_n)}", status="pending", gateway="razorpay",
                       created_at=datetime.utcnow() - timedelta(hours=3)))
        db.commit()
    res = deliver(client, admin, jc["id"], payment={"method": "Cash at Counter", "amount": inv["total"]})
    assert res.status_code == 200, res.text
    assert waive(client, admin, unpaid_invoice(client, admin)[1]["id"], 1).status_code == 200


def test_pending_upi_claim_does_not_shrink_counter_payment(client, admin, monkeypatch):
    """Review #5: the gate and the allocation agree on what is owed (only driver money counts as covered)."""
    monkeypatch.setattr(get_settings(), "online_payments", True)
    _, jc, inv = ready_job(client, admin)
    cust_claim = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=admin, json={"utr": f"5{next(_n):011d}", "amount": 500})
    assert cust_claim.status_code in (200, 201), cust_claim.text
    status = client.get(f"/api/invoices/{inv['id']}/handover-status", headers=admin).json()
    res = deliver(client, admin, jc["id"], payment={"method": "Cash at Counter", "amount": status["totalOwed"]})
    assert res.status_code == 200, res.text


def test_customer_cannot_see_waiver_reasons(client, admin):
    """Review #8: the owner's private reason stays private."""
    cust = login(client, "vikram@torqx.com")
    sid = client.get("/api/services").json()[0]["id"]
    me = client.get("/api/auth/me", headers=cust).json()
    bk = client.post("/api/bookings", headers=cust, json={
        "customerName": me["name"], "customerPhone": me.get("phone") or "+91 90000 11111", "customerEmail": me["email"],
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleRegNumber": f"MH 12 WV {next(_n):04d}", "serviceId": sid,
        "serviceDate": (date.today() + timedelta(days=next(_day))).isoformat(), "serviceTime": "11:30 AM - 01:30 PM"}).json()
    inv = make_invoice(client, admin, bk["id"])
    assert waive(client, admin, inv["id"], 1, reason="Private note").status_code == 200
    got = client.get(f"/api/invoices/{inv['id']}", headers=cust).json()
    assert "waivers" not in got and got["waivedAmount"] == 1
    assert client.get(f"/api/invoices/{inv['id']}", headers=admin).json()["waivers"]
