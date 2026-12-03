"""Real payments: UPI claims verified by staff, and Razorpay (order -> signed verify / webhook). No simulated customer pay."""
import hashlib
import hmac
import json
from datetime import date, timedelta
from itertools import count

import pytest

from app.config import get_settings
from app.services import razorpay

from .conftest import login
from .test_staff import make_staff

_day = count(20)
_order = count(1)
KEY_SECRET = "test_key_secret"
HOOK_SECRET = "test_webhook_secret"


def _unpaid_invoice(client, admin, customer_email="vikram@torqx.com") -> dict:
    """A fresh booking for the customer with an invoice nobody has paid yet."""
    sid = client.get("/api/services").json()[0]["id"]
    d = next(_day)
    booking = client.post("/api/bookings", json={
        "customerName": "Vikram Malhotra", "customerPhone": "+91 98221 44556", "customerEmail": customer_email,
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleRegNumber": f"MH 12 PM {d:04d}",
        "serviceId": sid, "serviceDate": (date.today() + timedelta(days=d)).isoformat(), "serviceTime": "11:30 AM - 01:30 PM",
    })
    assert booking.status_code == 201, booking.text
    inv = client.post(f"/api/invoices/from-booking/{booking.json()['id']}", headers=admin)
    assert inv.status_code == 201, inv.text
    return inv.json()


def _invoice(client, admin, inv_id) -> dict:
    return client.get(f"/api/invoices/{inv_id}", headers=admin).json()


# ------------------------------------------------------------------ no more instant "pay"
def test_customer_cannot_mark_an_invoice_paid(client, admin, customer):
    inv = _unpaid_invoice(client, admin)
    for method in ("UPI", "Card", "Razorpay", "Cash at Counter"):
        assert client.post(f"/api/invoices/{inv['id']}/pay", headers=customer, json={"method": method}).status_code == 403
    assert _invoice(client, admin, inv["id"])["paymentStatus"] == "pending"


# ------------------------------------------------------------------ UPI
def test_upi_claim_waits_for_staff_verification(client, admin, customer):
    inv = _unpaid_invoice(client, admin)
    assert client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "12ab"}).status_code == 422
    res = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "4123 4567 8901"})
    assert res.status_code == 201, res.text
    claim = res.json()
    assert claim["status"] == "pending" and claim["utr"] == "412345678901" and claim["amount"] == inv["total"]
    assert _invoice(client, admin, inv["id"])["paymentStatus"] == "pending"  # not paid until verified

    # one claim at a time per invoice
    again = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "999999999999"})
    assert again.status_code == 409

    queue = client.get("/api/payments", params={"status": "pending"}, headers=admin).json()
    row = next(p for p in queue if p["id"] == claim["id"])
    assert row["invoiceNumber"] == inv["invoiceNumber"] and row["customerName"] == "Vikram Malhotra"
    assert any(p["status"] == "pending" for p in client.get(f"/api/invoices/{inv['id']}/payments", headers=customer).json())

    res = client.post(f"/api/payments/{claim['id']}/verify", headers=admin)
    assert res.status_code == 200, res.text
    assert res.json()["payment"]["status"] == "success" and res.json()["payment"]["verifiedBy"]
    paid = _invoice(client, admin, inv["id"])
    assert paid["paymentStatus"] == "paid" and paid["remainingAmount"] == 0 and paid["transactionId"] == "412345678901"
    assert client.post(f"/api/payments/{claim['id']}/verify", headers=admin).status_code == 409
    notes = client.get("/api/notifications", headers=customer).json()
    assert any(inv["invoiceNumber"] in n["message"] for n in notes)


def test_rejected_claim_and_utr_reuse(client, admin, customer):
    inv = _unpaid_invoice(client, admin)
    claim = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "555555555555"}).json()
    res = client.post(f"/api/payments/{claim['id']}/reject", headers=admin, json={"reason": "Not in bank statement"})
    assert res.status_code == 200 and res.json()["payment"]["status"] == "rejected"
    assert _invoice(client, admin, inv["id"])["paymentStatus"] == "pending"
    assert client.post(f"/api/payments/{claim['id']}/verify", headers=admin).status_code == 409

    # a rejected UTR may be sent again (typo fixed by the bank, etc.); a verified one never
    claim = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "555555555555"}).json()
    assert client.post(f"/api/payments/{claim['id']}/verify", headers=admin).status_code == 200
    other = _unpaid_invoice(client, admin)
    assert client.post(f"/api/invoices/{other['id']}/upi-claim", headers=customer, json={"utr": "555555555555"}).status_code == 409


def test_partial_upi_claim(client, admin, customer):
    inv = _unpaid_invoice(client, admin)
    too_much = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "777777777777", "amount": inv["total"] + 1})
    assert too_much.status_code == 422
    claim = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "777777777777", "amount": 500}).json()
    client.post(f"/api/payments/{claim['id']}/verify", headers=admin)
    half = _invoice(client, admin, inv["id"])
    assert half["paymentStatus"] == "partially_paid" and half["remainingAmount"] == inv["total"] - 500


def test_payment_permissions(client, admin, customer, tech):
    inv = _unpaid_invoice(client, admin)
    claim = client.post(f"/api/invoices/{inv['id']}/upi-claim", headers=customer, json={"utr": "888888888888"}).json()
    desk = make_staff(client, admin, "desk.pay@example.com", permissions=["invoices.view"])
    assert client.get("/api/payments", headers=desk).status_code == 200  # can see the queue
    for headers in (desk, customer, tech):
        assert client.post(f"/api/payments/{claim['id']}/verify", headers=headers).status_code == 403
        assert client.post(f"/api/payments/{claim['id']}/reject", headers=headers, json={"reason": "x"}).status_code == 403
    assert client.get("/api/payments", headers=customer).status_code == 403
    accountant = make_staff(client, admin, "acct.pay@example.com", permissions=["invoices.manage"])
    assert client.post(f"/api/payments/{claim['id']}/verify", headers=accountant).status_code == 200

    # someone else's invoice
    stranger = client.post("/api/auth/register", json={"name": "Stranger", "email": "stranger.pay@example.com",
                                                       "phone": "+91 90000 77777", "password": "Stranger#123"})
    assert stranger.status_code in (200, 201), stranger.text
    other = _unpaid_invoice(client, admin)
    s = login(client, "stranger.pay@example.com", "Stranger#123")
    assert client.post(f"/api/invoices/{other['id']}/upi-claim", headers=s, json={"utr": "121212121212"}).status_code == 403


def test_staff_still_record_counter_payments(client, admin):
    inv = _unpaid_invoice(client, admin)
    res = client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": 100})
    assert res.status_code == 200 and res.json()["invoice"]["paidAmount"] == 100
    payments = client.get(f"/api/invoices/{inv['id']}/payments", headers=admin).json()
    assert payments[-1]["status"] == "success" and payments[-1]["verifiedBy"]


# ------------------------------------------------------------------ Razorpay
def test_razorpay_is_off_without_keys(client, admin, customer):
    cfg = client.get("/api/payments/config").json()
    assert cfg["upi"] is True and cfg["razorpay"] is False and "razorpayKeyId" not in cfg
    inv = _unpaid_invoice(client, admin)
    assert client.post(f"/api/invoices/{inv['id']}/razorpay/order", headers=customer).status_code == 409


@pytest.fixture
def razorpay_on(monkeypatch):
    s = get_settings()
    monkeypatch.setattr(s, "razorpay_key_id", "rzp_test_123")
    monkeypatch.setattr(s, "razorpay_key_secret", KEY_SECRET)
    monkeypatch.setattr(s, "razorpay_webhook_secret", HOOK_SECRET)
    calls = []

    def fake_create_order(amount_paise, receipt, notes):
        calls.append(amount_paise)
        return {"id": f"order_test_{next(_order)}", "amount": amount_paise, "currency": "INR"}  # unique, like Razorpay's

    monkeypatch.setattr(razorpay, "create_order", fake_create_order)
    return calls


def _sign(secret: str, message: bytes) -> str:
    return hmac.new(secret.encode(), message, hashlib.sha256).hexdigest()


def test_razorpay_checkout_and_signature(client, admin, customer, razorpay_on):
    cfg = client.get("/api/payments/config").json()
    assert cfg["razorpay"] is True and cfg["razorpayKeyId"] == "rzp_test_123"
    inv = _unpaid_invoice(client, admin)
    order = client.post(f"/api/invoices/{inv['id']}/razorpay/order", headers=customer)
    assert order.status_code == 200, order.text
    o = order.json()
    assert o["amount"] == inv["total"] * 100 and o["keyId"] == "rzp_test_123" and razorpay_on == [inv["total"] * 100]

    body = {"orderId": o["orderId"], "paymentId": "pay_test_1", "signature": "bad"}
    r = client.post("/api/payments/razorpay/verify", headers=customer, json=body); assert r.status_code == 400, r.text
    assert _invoice(client, admin, inv["id"])["paymentStatus"] == "pending"

    body["signature"] = _sign(KEY_SECRET, f"{o['orderId']}|pay_test_1".encode())
    res = client.post("/api/payments/razorpay/verify", headers=customer, json=body)
    assert res.status_code == 200, res.text
    assert res.json()["invoice"]["paymentStatus"] == "paid"
    # the browser retries: no second charge
    assert client.post("/api/payments/razorpay/verify", headers=customer, json=body).status_code == 200
    payments = client.get(f"/api/invoices/{inv['id']}/payments", headers=customer).json()
    assert [p["status"] for p in payments] == ["success"] and payments[0]["transactionId"] == "pay_test_1"


def test_razorpay_webhook(client, admin, customer, razorpay_on):
    inv = _unpaid_invoice(client, admin)
    o = client.post(f"/api/invoices/{inv['id']}/razorpay/order", headers=customer).json()
    event = {"event": "payment.captured", "payload": {"payment": {"entity": {
        "id": "pay_hook_1", "order_id": o["orderId"], "amount": o["amount"], "status": "captured"}}}}
    raw = json.dumps(event).encode()
    bad = client.post("/api/webhooks/razorpay", content=raw, headers={"X-Razorpay-Signature": "nope", "Content-Type": "application/json"})
    assert bad.status_code == 400
    good = {"X-Razorpay-Signature": _sign(HOOK_SECRET, raw), "Content-Type": "application/json"}
    assert client.post("/api/webhooks/razorpay", content=raw, headers=good).status_code == 200
    assert client.post("/api/webhooks/razorpay", content=raw, headers=good).status_code == 200  # retried by Razorpay
    paid = _invoice(client, admin, inv["id"])
    assert paid["paymentStatus"] == "paid" and paid["paidAmount"] == inv["total"]
    # unknown events are acknowledged and ignored
    other = json.dumps({"event": "order.paid", "payload": {}}).encode()
    assert client.post("/api/webhooks/razorpay", content=other,
                       headers={"X-Razorpay-Signature": _sign(HOOK_SECRET, other), "Content-Type": "application/json"}).status_code == 200
