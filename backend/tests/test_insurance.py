"""Part 4: insurance claims. Cashless: the insurer pays its share to the garage; the customer only owes the rest."""
from itertools import count

import pytest

from app.config import get_settings
from app.services import mailer

from .test_advances import checked_in, quote, start  # noqa: F401
from .test_dues import ask, deliver, invoice, make_invoice, new_booking, pending_rows, ready_job, unpaid_invoice  # noqa: F401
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


def phone() -> str:
    return f"+91 93210 {next(_n):05d}"


def claim(client, headers, booking_id, **body):
    data = {"mode": "cashless", "insurerName": "Acme General", "policyNumber": "POL-1", "claimNumber": f"CLM-{next(_n)}", **body}
    return client.put(f"/api/bookings/{booking_id}/insurance-claim", headers=headers, json=data)


def receivables(client, headers):
    return client.get("/api/insurance-claims", headers=headers).json()


def split_job(client, admin, phone_no=None):
    """A job at QC with a cashless claim covering 60% of the bill. Returns (booking, job card, invoice, share)."""
    b, jc, inv = ready_job(client, admin, phone=phone_no or phone())
    share = int(inv["total"] * 0.6)
    res = claim(client, admin, b["id"], approvedAmount=share)
    assert res.status_code == 200, res.text
    return b, jc, invoice(client, admin, inv["id"]), share


def test_cashless_split_customer_pays_share_only(client, admin):
    b, jc, inv, share = split_job(client, admin)
    assert inv["insurerShare"] == share and inv["remainingAmount"] == inv["total"] - share
    assert deliver(client, admin, jc["id"], payment={"method": "Cash at Counter", "amount": inv["total"] - share}).status_code == 200
    assert invoice(client, admin, inv["id"])["paymentStatus"] == "paid"
    row = next(r for r in receivables(client, admin) if r["invoiceId"] == inv["id"])
    assert row["receivable"] == share


def test_claim_before_invoice_applies_on_creation(client, admin):
    b = new_booking(client, phone=phone())
    claim(client, admin, b["id"], approvedAmount=500)
    inv = make_invoice(client, admin, b["id"])
    assert inv["insurerShare"] == 500 and inv["remainingAmount"] == inv["total"] - 500


def test_cashless_customer_share_only_in_dues(client, admin):
    p = phone()
    b, jc, inv, share = split_job(client, admin, p)
    req = ask(client, admin, inv["id"]).json()
    assert req["amount"] == inv["total"] - share
    client.post(f"/api/due-approvals/{req['id']}/approve", headers=admin, json={})
    assert deliver(client, admin, jc["id"]).status_code == 200
    owed = [i for c in client.get("/api/dues", headers=admin).json() for i in c["invoices"] if i["invoiceId"] == inv["id"]]
    assert owed and owed[0]["remaining"] == inv["total"] - share
    nb = new_booking(client, phone=p)
    row = next(r for r in client.get("/api/bookings", headers=admin).json() if r["id"] == nb["id"])
    assert row["customerDue"] == inv["total"] - share


def test_reimbursement_changes_nothing(client, admin):
    b, inv = unpaid_invoice(client, admin)
    res = claim(client, admin, inv["bookingId"], mode="reimbursement", claimNumber="CLM-R1")
    assert res.status_code == 200, res.text
    got = invoice(client, admin, inv["id"])
    assert got["remainingAmount"] == got["total"] and got["insurerShare"] == 0
    assert got["insuranceClaim"]["claimNumber"] == "CLM-R1" and got["insuranceClaim"]["insurerName"] == "Acme General"


def _pay_insurer(client, headers, claim_id, amount, **extra):
    return client.post(f"/api/insurance-claims/{claim_id}/payments", headers=headers, json={"amount": amount, **extra})


def test_insurer_payment_settles_receivable(client, admin):
    b, jc, inv, share = split_job(client, admin)
    cid = invoice(client, admin, inv["id"])["insuranceClaim"]["id"]
    assert _pay_insurer(client, admin, cid, share + 1).status_code == 422
    assert _pay_insurer(client, admin, cid, share, reference="NEFT123").status_code == 200
    row = next(r for r in client.get("/api/insurance-claims", params={"status": "settled"}, headers=admin).json() if r["id"] == cid)
    assert row["receivable"] == 0 and row["status"] == "settled"
    got = invoice(client, admin, inv["id"])
    assert got["paidAmount"] == inv["paidAmount"]
    rows = client.get(f"/api/invoices/{inv['id']}/payments", headers=admin).json()
    assert any(r["gateway"] == "insurer" and r["amount"] == share for r in rows)


def test_insurer_payment_same_request_once(client, admin):
    b, jc, inv, share = split_job(client, admin)
    cid = invoice(client, admin, inv["id"])["insuranceClaim"]["id"]
    assert _pay_insurer(client, admin, cid, 100, requestId="INS-1").status_code == 200
    assert _pay_insurer(client, admin, cid, 100, requestId="INS-1").status_code == 200
    row = next(r for r in receivables(client, admin) if r["id"] == cid)
    assert row["insurerPaid"] == 100


def _left_with_short_claim(client, admin, p=None):
    b, jc, inv, share = split_job(client, admin, p)
    assert share > 300
    assert deliver(client, admin, jc["id"], payment={"method": "Cash at Counter", "amount": inv["total"] - share}).status_code == 200
    cid = invoice(client, admin, inv["id"])["insuranceClaim"]["id"]
    assert _pay_insurer(client, admin, cid, share - 300).status_code == 200
    return b, inv, cid


def test_close_short_customer_pays_after_car_left(client, admin):
    b, inv, cid = _left_with_short_claim(client, admin)
    res = client.post(f"/api/insurance-claims/{cid}/close-short", headers=admin, json={"action": "customer_pays", "reason": "Depreciation cut"})
    assert res.status_code == 200, res.text
    assert invoice(client, admin, inv["id"])["remainingAmount"] == 300
    owed = [i for c in client.get("/api/dues", headers=admin).json() for i in c["invoices"] if i["invoiceId"] == inv["id"]]
    assert owed and owed[0]["remaining"] == 300
    approved = client.get("/api/due-approvals", params={"status": "approved"}, headers=admin).json()
    assert any(a["invoiceId"] == inv["id"] and a["source"] == "insurer_short" for a in approved)


def test_close_short_waive_not_counted_as_customer_waiver(client, admin):
    p = phone()
    b, inv, cid = _left_with_short_claim(client, admin, p)
    before = invoice(client, admin, inv["id"])["waivedAmount"]
    assert client.post(f"/api/insurance-claims/{cid}/close-short", headers=admin, json={"action": "waive", "reason": "Not worth chasing"}).status_code == 200
    got = invoice(client, admin, inv["id"])
    assert got["waivedAmount"] == before + 300 and got["remainingAmount"] == 0
    assert all(w.get("source") == "insurer_short" for w in got["waivers"])
    nb, jc, tech = checked_in(client, admin, phone=p)
    row = next(r for r in client.get("/api/bookings", headers=admin).json() if r["id"] == nb["id"])
    assert row["customerWaived"] == 0
    assert "waived_before" not in client.get(f"/api/bookings/{nb['id']}", headers=admin).json()["advanceRequirement"]["reasons"]


def test_share_raised_after_customer_paid_flags_refund(client, admin):
    b, inv = unpaid_invoice(client, admin)
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    res = claim(client, admin, inv["bookingId"], approvedAmount=600)
    assert res.status_code == 200 and res.json()["customerRefundDue"] == 600
    notes = client.get("/api/notifications", headers=admin).json()
    assert any("refund" in n["message"].lower() and inv["invoiceNumber"] in n["message"] for n in notes)


def test_share_lowered_after_car_left_goes_to_dues(client, admin):
    b, jc, inv, share = split_job(client, admin)
    assert deliver(client, admin, jc["id"], payment={"method": "Cash at Counter", "amount": inv["total"] - share}).status_code == 200
    assert claim(client, admin, b["id"], approvedAmount=share - 200).status_code == 200
    owed = [i for c in client.get("/api/dues", headers=admin).json() for i in c["invoices"] if i["invoiceId"] == inv["id"]]
    assert owed and owed[0]["remaining"] == 200


def test_claim_permissions(client, admin):
    b, jc, inv, share = split_job(client, admin)
    cid = invoice(client, admin, inv["id"])["insuranceClaim"]["id"]
    desk = make_staff(client, admin, f"ins.desk{next(_n)}@example.com", permissions=["invoices.view"])
    manager = make_staff(client, admin, f"ins.mgr{next(_n)}@example.com", permissions=["invoices.manage", "jobcards.manage"])
    assert claim(client, desk, b["id"], approvedAmount=1).status_code == 403
    assert client.get("/api/insurance-claims", headers=desk).status_code == 200
    assert client.post(f"/api/insurance-claims/{cid}/close-short", headers=manager, json={"action": "waive", "reason": "x"}).status_code == 403


def test_cashless_quote_advance_uses_customer_share(client, admin):
    b, jc, tech = checked_in(client, admin)
    q = quote(client, tech, b["id"], 34000)
    claim(client, admin, b["id"])  # no approved amount yet: no big-quote advance
    client.post(f"/api/bookings/{b['id']}/quotation/respond", headers=admin, json={"status": "approved"})
    assert client.get(f"/api/bookings/{b['id']}", headers=admin).json()["advanceRequirement"]["required"] == 0
    claim(client, admin, b["id"], approvedAmount=q["total"] - 4000)
    req = client.get(f"/api/bookings/{b['id']}", headers=admin).json()["advanceRequirement"]
    assert req["base"] == 4000 and req["required"] == 0


# ------------------------------------------------------------------ final review fixes
def test_edit_after_close_short_keeps_the_close(client, admin):
    """Review C1: saving the claim again after a short close must not bring the old share back."""
    b, inv, cid = _left_with_short_claim(client, admin)
    client.post(f"/api/insurance-claims/{cid}/close-short", headers=admin, json={"action": "waive", "reason": "Depreciation"})
    before = invoice(client, admin, inv["id"])
    claim_now = before["insuranceClaim"]
    same = claim(client, admin, b["id"], approvedAmount=claim_now["approvedAmount"], claimNumber=claim_now["claimNumber"], notes="Filed")
    assert same.status_code == 200, same.text
    after = invoice(client, admin, inv["id"])
    assert after["insurerShare"] == before["insurerShare"] and after["remainingAmount"] == before["remainingAmount"]
    assert same.json()["customerRefundDue"] == 0
    assert claim(client, admin, b["id"], approvedAmount=claim_now["approvedAmount"] + 100).status_code == 409


def test_mode_or_amount_locked_after_insurer_paid(client, admin):
    """Review I2: once the insurer paid, the claim can't be turned into reimbursement or lose its amount."""
    b, jc, inv, share = split_job(client, admin)
    cid = invoice(client, admin, inv["id"])["insuranceClaim"]["id"]
    assert _pay_insurer(client, admin, cid, 100).status_code == 200
    assert claim(client, admin, b["id"], mode="reimbursement").status_code == 409
    assert claim(client, admin, b["id"], approvedAmount=None).status_code == 409
    assert invoice(client, admin, inv["id"])["insurerShare"] == share
