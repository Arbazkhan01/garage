"""Pay at handover: online payments can be switched off, and drivers record money collected on the drop
(pending until the office confirms it reached the garage)."""
from datetime import date, timedelta
from itertools import count

import pytest

from app.config import get_settings

from .conftest import login
from .test_staff import make_staff

_day = count(60)
_drivers = count(1)


@pytest.fixture
def online_off(monkeypatch):
    monkeypatch.setattr(get_settings(), "online_payments", False)


def _booking_with_invoice(client, admin) -> tuple[str, dict]:
    sid = client.get("/api/services").json()[0]["id"]
    d = next(_day)
    booking = client.post("/api/bookings", json={
        "customerName": "Vikram Malhotra", "customerPhone": "+91 98221 44556", "customerEmail": "vikram@torqx.com",
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleRegNumber": f"MH 14 DR {d:04d}",
        "serviceId": sid, "serviceDate": (date.today() + timedelta(days=d)).isoformat(), "serviceTime": "11:30 AM - 01:30 PM",
    })
    assert booking.status_code == 201, booking.text
    inv = client.post(f"/api/invoices/from-booking/{booking.json()['id']}", headers=admin)
    assert inv.status_code == 201, inv.text
    return booking.json()["id"], inv.json()


def _drop_trip(client, admin, booking_id: str, ready: bool = True) -> tuple[dict, str]:
    """A driver with a pickup/drop trip on the booking, moved up to 'ready for drop' (or left at the workshop)."""
    n = next(_drivers)
    driver = make_staff(client, admin, f"collector{n}@example.com", role="driver", name=f"Collector {n}")
    did = client.get("/api/auth/me", headers=driver).json()["id"]
    res = client.post("/api/pickup-drop", headers=admin, json={
        "bookingId": booking_id, "pickupAddress": "Wagholi, Pune", "dropAddress": "Wagholi, Pune", "date": "2026-12-10", "time": "10:00 AM"})
    assert res.status_code == 201, res.text
    rid = res.json()["id"]
    client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverUserId": did})
    for step in ("DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP"):
        assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": step}).status_code == 200
    if ready:
        assert client.post(f"/api/pickup-drop/{rid}/status", headers=admin, json={"status": "READY_FOR_DROP"}).status_code == 200
    return driver, rid


def _task(client, driver, rid) -> dict:
    return next(t for t in client.get("/api/driver/tasks", headers=driver).json() if t["id"] == rid)


def _invoice(client, admin, inv_id) -> dict:
    return client.get(f"/api/invoices/{inv_id}", headers=admin).json()


# ------------------------------------------------------------------ online payments switch
def test_config_reports_online_payments_off(client, online_off):
    cfg = client.get("/api/payments/config").json()
    assert cfg["online"] is False and cfg["upi"] is False and cfg["razorpay"] is False


def test_customer_cannot_pay_online_when_switched_off(client, admin, customer, online_off):
    _, inv = _booking_with_invoice(client, admin)
    res = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "412345678911"})
    assert res.status_code == 409 and "handover" in res.json()["detail"].lower()
    assert client.post(f"/api/invoices/{inv['id']}/razorpay/order", headers=customer).status_code == 409
    assert _invoice(client, admin, inv["id"])["paymentStatus"] == "pending"

    # the counter still works
    res = client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    assert res.status_code == 200 and res.json()["invoice"]["paymentStatus"] == "paid"


def test_config_reports_online_payments_on_by_test_default(client):
    cfg = client.get("/api/payments/config").json()
    assert cfg["online"] is True and cfg["upi"] is True


# ------------------------------------------------------------------ driver collects on the drop
def test_driver_collects_cash_and_office_confirms(client, admin, customer, online_off):
    booking_id, inv = _booking_with_invoice(client, admin)
    driver, rid = _drop_trip(client, admin, booking_id)

    task = _task(client, driver, rid)
    assert task["amountDue"] == inv["total"] and task["invoiceNumber"] == inv["invoiceNumber"]
    assert task["collectionPending"] is False

    res = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": inv["total"]})
    assert res.status_code == 201, res.text
    assert res.json()["collectionPending"] is True
    assert _invoice(client, admin, inv["id"])["paymentStatus"] == "pending"  # not paid until the office confirms

    # one open collection per invoice
    again = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 100})
    assert again.status_code == 409

    queue = client.get("/api/payments", params={"status": "pending"}, headers=admin).json()
    row = next(p for p in queue if p["invoiceId"] == inv["id"])
    assert row["gateway"] == "driver" and row["method"] == "Cash" and row["amount"] == inv["total"]
    assert row["collectedBy"].startswith("Collector")
    notes = client.get("/api/notifications", headers=admin).json()
    assert any(inv["invoiceNumber"] in n["message"] and "collected" in n["message"].lower() for n in notes)

    res = client.post(f"/api/payments/{row['id']}/verify", headers=admin)
    assert res.status_code == 200, res.text
    paid = _invoice(client, admin, inv["id"])
    assert paid["paymentStatus"] == "paid" and paid["paymentMethod"] == "Cash"
    task = _task(client, driver, rid)
    assert task["amountDue"] == 0 and task["collectionPending"] is False


def test_driver_upi_collection_and_partial_amount(client, admin, online_off):
    booking_id, inv = _booking_with_invoice(client, admin)
    driver, rid = _drop_trip(client, admin, booking_id)
    part = inv["total"] // 2
    res = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "UPI", "amount": part, "reference": "4123 4567 8999"})
    assert res.status_code == 201, res.text
    row = next(p for p in client.get("/api/payments", params={"status": "pending"}, headers=admin).json() if p["invoiceId"] == inv["id"])
    assert row["method"] == "UPI" and row["transactionId"] == "412345678999" and row["amount"] == part
    client.post(f"/api/payments/{row['id']}/verify", headers=admin)
    assert _invoice(client, admin, inv["id"])["paymentStatus"] == "partially_paid"
    assert _task(client, driver, rid)["amountDue"] == inv["total"] - part


def test_driver_collection_rules(client, admin, online_off):
    booking_id, inv = _booking_with_invoice(client, admin)
    driver, rid = _drop_trip(client, admin, booking_id, ready=False)

    # the car is still being serviced: nothing to collect yet, and no money shown
    assert _task(client, driver, rid).get("amountDue") is None
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 100}).status_code == 409

    client.post(f"/api/pickup-drop/{rid}/status", headers=admin, json={"status": "READY_FOR_DROP"})
    too_much = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": inv["total"] + 1})
    assert too_much.status_code == 422
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cheque", "amount": 100}).status_code == 422
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 0}).status_code == 422

    # another driver can't record money on this trip; office and customers can't use the driver endpoint
    other, _ = _drop_trip(client, admin, _booking_with_invoice(client, admin)[0])
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=other, json={"method": "Cash", "amount": 100}).status_code == 404
    for headers in (admin, login(client, "vikram@torqx.com")):
        assert client.post(f"/api/driver/tasks/{rid}/collect", headers=headers, json={"method": "Cash", "amount": 100}).status_code == 403

    # delivered trips can still record what was taken at the door
    client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED"})
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 100}).status_code == 201


def test_no_invoice_yet_means_nothing_to_collect(client, admin, online_off):
    sid = client.get("/api/services").json()[0]["id"]
    d = next(_day)
    booking = client.post("/api/bookings", json={
        "customerName": "No Invoice", "customerPhone": "+91 98221 40000", "customerEmail": "noinv@example.com",
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleRegNumber": f"MH 14 NI {d:04d}",
        "serviceId": sid, "serviceDate": (date.today() + timedelta(days=d)).isoformat(), "serviceTime": "11:30 AM - 01:30 PM",
    }).json()
    driver, rid = _drop_trip(client, admin, booking["id"])
    assert _task(client, driver, rid)["amountDue"] is None
    res = client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": 500})
    assert res.status_code == 409 and "invoice" in res.json()["detail"].lower()


def test_rejected_driver_collection_does_not_message_the_customer(client, admin, customer, online_off):
    booking_id, inv = _booking_with_invoice(client, admin)
    driver, rid = _drop_trip(client, admin, booking_id)
    client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": inv["total"]})
    row = next(p for p in client.get("/api/payments", params={"status": "pending"}, headers=admin).json() if p["invoiceId"] == inv["id"])
    before = len(client.get("/api/notifications", headers=customer).json())
    res = client.post(f"/api/payments/{row['id']}/reject", headers=admin, json={"reason": "Cash not handed in"})
    assert res.status_code == 200
    assert len(client.get("/api/notifications", headers=customer).json()) == before
    task = _task(client, driver, rid)
    assert task["collectionPending"] is False and task["amountDue"] == inv["total"]
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(log["action"] == "DRIVER_COLLECTION_REJECTED" for log in logs)


def test_completing_the_job_card_does_not_double_count_a_driver_collection(client, admin, online_off):
    """Delivering the job card normally settles the balance as 'Collected at handover'. If a driver already
    recorded the money, that collection is what the office confirms instead, so nothing is counted twice."""
    from .test_technician import QC_KEYS, _checked_in_job

    tech = make_staff(client, admin, "handover.tech@example.com", role="technician", name="Handover Tech")
    tid = next(t["id"] for t in client.get("/api/technicians", headers=admin).json() if t["name"] == "Handover Tech")
    jc = _checked_in_job(client, admin, tid, "MH 12 HO 0001")
    for step in ("DIAGNOSIS", "WORK_IN_PROGRESS"):
        assert client.post(f"/api/job-cards/{jc['id']}/status", json={"status": step}, headers=tech).status_code == 200
    qc = client.post(f"/api/job-cards/{jc['id']}/quality-check", headers=tech,
                     json={"inspectorName": "QA", "items": {k: "PASS" for k in QC_KEYS}})
    assert qc.json()["passed"] is True
    inv = next(i for i in client.get("/api/invoices", headers=admin).json() if i["bookingId"] == jc["bookingId"])

    driver, rid = _drop_trip(client, admin, jc["bookingId"])
    assert client.post(f"/api/driver/tasks/{rid}/collect", headers=driver, json={"method": "Cash", "amount": inv["total"]}).status_code == 201

    res = client.post(f"/api/job-cards/{jc['id']}/deliver", json={"deliveryType": "workshop_pickup"}, headers=admin)
    assert res.status_code == 200, res.text
    after = _invoice(client, admin, inv["id"])
    assert after["paymentStatus"] == "pending" and after["paidAmount"] == 0  # not settled a second way

    row = next(p for p in client.get("/api/payments", params={"status": "pending"}, headers=admin).json() if p["invoiceId"] == inv["id"])
    assert client.post(f"/api/payments/{row['id']}/verify", headers=admin).status_code == 200
    paid = _invoice(client, admin, inv["id"])
    assert paid["paymentStatus"] == "paid" and paid["paidAmount"] == inv["total"] and paid["paymentMethod"] == "Cash"
