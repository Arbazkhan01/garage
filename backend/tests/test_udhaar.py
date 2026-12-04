"""Udhaar core: money before the bill, owner-approved credit, delivery gates, Baaki khata."""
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


def new_booking(client, name="Udhaar Customer", phone=None, email=None) -> dict:
    n = next(_n)
    d = next(_day)
    sid = client.get("/api/services").json()[0]["id"]
    res = client.post("/api/bookings", json={
        "customerName": name, "customerPhone": phone or f"+91 97000 {n:05d}", "customerEmail": email or f"udhaar{n}@example.com",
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
    assert any(inv["invoiceNumber"] in n["message"] and "udhaar" in n["title"].lower() for n in owner_notes)
    assert any("udhaar" in subject.lower() for _, subject, _ in outbox)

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
def test_driver_requests_udhaar_and_waits(client, admin, outbox):
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    t = task(client, driver, rid)
    assert t["uncovered"] == inv["total"] and t["dueApproval"] is None

    res = client.post(f"/api/driver/tasks/{rid}/due-approval", headers=driver, json={"reason": "Customer short on cash", "promiseDate": future(3)})
    assert res.status_code == 200, res.text
    t = res.json()
    assert t["dueApproval"]["status"] == "pending" and t["dueApproval"]["requestedAt"]
    assert any("udhaar" in subject.lower() for _, subject, _ in outbox)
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


def test_driver_udhaar_only_on_drop_leg(client, admin):
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="VEHICLE_PICKED_UP")
    res = client.post(f"/api/driver/tasks/{rid}/due-approval", headers=driver, json={"reason": "x", "promiseDate": future(3)})
    assert res.status_code == 409


def test_driver_task_has_owner_phone(client, admin):
    b, _ = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"])
    phone = task(client, driver, rid)["ownerPhone"]
    assert phone and any(ch.isdigit() for ch in phone)


# ------------------------------------------------------------------ Task 6: Baaki khata, booking badge, overdue alert
def udhaar_on(client, admin, promise=None, **kw) -> tuple[dict, dict]:
    """An invoice with ₹500 paid and the rest on approved udhaar."""
    b, inv = unpaid_invoice(client, admin, **kw)
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": 500})
    req = ask(client, admin, inv["id"], promise=promise).json()
    client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={})
    return b, invoice(client, admin, inv["id"])


def khata_row(client, admin, phone: str) -> dict | None:
    digits = "".join(ch for ch in phone if ch.isdigit())[-10:]
    return next((c for c in client.get("/api/dues", headers=admin).json() if c["customerKey"] == digits), None)


def test_khata_lists_only_approved_open_dues(client, admin):
    b, inv = udhaar_on(client, admin, name="Khata One", phone="+91 95555 00001")
    _, other = unpaid_invoice(client, admin, phone="+91 95555 00002")  # owing but no udhaar: not in the khata
    row = khata_row(client, admin, b["customerPhone"])
    assert row["customerName"] == "Khata One" and row["totalDue"] == inv["remainingAmount"] and row["overdue"] is False
    line = row["invoices"][0]
    assert line["invoiceNumber"] == inv["invoiceNumber"] and line["paid"] == 500 and line["promiseDate"] == future(7)
    assert line["approvedBy"] and line["daysSinceApproval"] == 0
    assert khata_row(client, admin, "+91 95555 00002") is None


def test_khata_clears_after_payment(client, admin):
    b, inv = udhaar_on(client, admin, phone="+91 95555 00003")
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "UPI", "amount": inv["remainingAmount"]})
    assert khata_row(client, admin, b["customerPhone"]) is None


def test_dues_group_phone_formats(client, admin):
    udhaar_on(client, admin, phone="+91 95555 00004")
    udhaar_on(client, admin, phone="9555500004")
    row = khata_row(client, admin, "9555500004")
    assert len(row["invoices"]) == 2


def test_booking_rows_show_customer_due(client, admin):
    _, inv = udhaar_on(client, admin, phone="+91 95555 00005")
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

    b, inv = udhaar_on(client, admin, name="Late Payer", phone="+91 95555 00006")
    with SessionLocal() as db:  # promise passed: make it yesterday
        for a in db.query(DueApproval).filter(DueApproval.invoice_id == inv["id"]):
            a.promise_date = (date.today() - timedelta(days=1)).isoformat()
        db.commit()
    assert khata_row(client, admin, b["customerPhone"])["overdue"] is True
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


def test_rejected_driver_money_after_delivery_shows_in_khata(client, admin):
    """Review #5: the car left on driver money that the office then rejects: the debt must be visible."""
    b, inv = unpaid_invoice(client, admin)
    driver, rid = driver_trip(client, admin, b["id"], upto="READY_FOR_DROP")
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": inv["total"]})
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"}).status_code == 200
    row = pending_rows(client, admin, invoiceId=inv["id"])[0]
    assert client.post(f"/api/payments/{row['id']}/reject", headers=admin, json={"reason": "Cash not handed in"}).status_code == 200
    khata = client.get("/api/dues", headers=admin).json()
    owed = [i for c in khata for i in c["invoices"] if i["invoiceId"] == inv["id"]]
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
