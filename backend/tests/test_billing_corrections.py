"""Owner billing corrections: void a wrong bill (a fresh one is made), record refunds, discount limits."""
import pytest

from .test_dues import invoice, make_invoice, new_booking
from .test_staff import make_staff


@pytest.fixture(scope="module")
def cashier(client, admin):
    return make_staff(client, admin, "cashier.billing@example.com", permissions=["invoices.manage"])


def _pay(client, headers, inv_id, amount):
    res = client.post(f"/api/invoices/{inv_id}/pay", headers=headers, json={"method": "Cash at Counter", "amount": amount})
    assert res.status_code == 200, res.text
    return res.json()


# ------------------------------------------------------------------ void + fresh bill
def test_void_makes_a_fresh_bill_and_moves_the_money(client, admin):
    b = new_booking(client)
    old = make_invoice(client, admin, b["id"])
    _pay(client, admin, old["id"], 500)

    res = client.post(f"/api/invoices/{old['id']}/void", headers=admin, json={"reason": "Wrong parts on the bill"})
    assert res.status_code == 200, res.text
    voided, fresh = res.json()["voided"], res.json()["replacement"]
    assert voided["paymentStatus"] == "void" and voided["voidReason"] == "Wrong parts on the bill"
    assert voided["paidAmount"] == 0 and voided["remainingAmount"] == 0
    assert fresh["id"] != old["id"] and fresh["invoiceNumber"] != old["invoiceNumber"]
    assert fresh["paidAmount"] == 500 and fresh["remainingAmount"] == fresh["total"] - 500

    assert client.get(f"/api/bookings/{b['id']}/invoice", headers=admin).json()["id"] == fresh["id"]
    # A void bill takes no more money and can't be voided twice.
    assert client.post(f"/api/invoices/{old['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": 1}).status_code == 409
    assert client.post(f"/api/invoices/{old['id']}/void", headers=admin, json={"reason": "Again please"}).status_code == 409
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(l["action"] == "VOID_INVOICE" and old["invoiceNumber"] in l["details"] for l in logs)


def test_void_refused_while_a_waiver_stands(client, admin):
    b = new_booking(client)
    inv = make_invoice(client, admin, b["id"])
    res = client.post(f"/api/invoices/{inv['id']}/waive", headers=admin, json={"amount": 100, "reason": "Regular customer"})
    assert res.status_code == 200, res.text
    res = client.post(f"/api/invoices/{inv['id']}/void", headers=admin, json={"reason": "Wrong labour"})
    assert res.status_code == 409 and "waiver" in res.json()["detail"].lower()


def test_void_needs_owner_and_reason(client, admin, cashier):
    b = new_booking(client)
    inv = make_invoice(client, admin, b["id"])
    assert client.post(f"/api/invoices/{inv['id']}/void", headers=cashier, json={"reason": "Wrong bill"}).status_code == 403
    assert client.post(f"/api/invoices/{inv['id']}/void", headers=admin, json={"reason": "no"}).status_code == 422


# ------------------------------------------------------------------ refunds
def test_advance_above_bill_shows_refund_due_and_refund_clears_it(client, admin, cashier):
    b = new_booking(client)
    estimate = b["priceBreakdown"]["grandTotal"]
    client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json={"method": "Cash at Counter", "amount": estimate})
    client.post(f"/api/bookings/{b['id']}/advance", headers=admin, json={"method": "Cash at Counter", "amount": 300})
    inv = make_invoice(client, admin, b["id"])
    extra = estimate + 300 - inv["total"]  # the bill's GST rounding can differ from the estimate by a rupee
    assert inv["refundDue"] == extra and extra > 0

    body = {"amount": extra, "method": "Cash at Counter", "note": "Returned at handover"}
    assert client.post(f"/api/invoices/{inv['id']}/refunds", headers=cashier, json=body).status_code == 403
    assert client.post(f"/api/invoices/{inv['id']}/refunds", headers=admin, json={**body, "amount": extra + 1}).status_code == 400
    res = client.post(f"/api/invoices/{inv['id']}/refunds", headers=admin, json=body)
    assert res.status_code == 201, res.text
    after = invoice(client, admin, inv["id"])
    assert after["refundDue"] == 0 and after["paymentStatus"] == "paid"
    assert after["refunds"][0]["amount"] == extra and after["refunds"][0]["method"] == "Cash at Counter"
    assert client.post(f"/api/invoices/{inv['id']}/refunds", headers=admin, json={**body, "amount": 1}).status_code == 400


def test_no_discount_once_money_was_paid(client, admin):
    """A paid bill is corrected by voiding it (a fresh bill is made), not by a discount."""
    b = new_booking(client)
    inv = make_invoice(client, admin, b["id"])
    _pay(client, admin, inv["id"], inv["total"])
    res = client.post(f"/api/invoices/{inv['id']}/discount", headers=admin, json={"amount": 100, "reason": "Late"})
    assert res.status_code == 409  # discounts only on a bill nobody has paid towards


# ------------------------------------------------------------------ discounts
def test_discount_rules_default_and_owner_edit(client, admin, cashier):
    assert client.get("/api/discount-rules", headers=cashier).json() == {"staffMaxPercent": 5}
    assert client.put("/api/discount-rules", headers=cashier, json={"staffMaxPercent": 50}).status_code == 403
    assert client.put("/api/discount-rules", headers=admin, json={"staffMaxPercent": 101}).status_code == 422


def test_staff_discount_within_limit_and_owner_above(client, admin, cashier):
    b = new_booking(client)
    inv = make_invoice(client, admin, b["id"])
    base = inv["subtotal"] - inv["discount"]

    small = base * 4 // 100
    res = client.post(f"/api/invoices/{inv['id']}/discount", headers=cashier, json={"amount": small, "reason": "Regular customer"})
    assert res.status_code == 200, res.text
    d = res.json()
    assert d["extraDiscount"] == small and d["discount"] == inv["discount"] + small
    taxable = base - small
    assert d["total"] == taxable + d["gst"] and d["remainingAmount"] == d["total"]

    big = base * 20 // 100
    res = client.post(f"/api/invoices/{inv['id']}/discount", headers=cashier, json={"amount": big, "reason": "Friend"})
    assert res.status_code == 403 and "5%" in res.json()["detail"]
    res = client.post(f"/api/invoices/{inv['id']}/discount", headers=admin, json={"amount": big, "reason": "Friend of the owner"})
    assert res.status_code == 200 and res.json()["extraDiscount"] == big
    assert client.post(f"/api/invoices/{inv['id']}/discount", headers=admin, json={"amount": base + 1, "reason": "Too much"}).status_code == 400

    # Setting 0 takes the discount off again.
    res = client.post(f"/api/invoices/{inv['id']}/discount", headers=admin, json={"amount": 0, "reason": "Removed"})
    assert res.json()["total"] == inv["total"] and res.json()["discount"] == inv["discount"]

    assert client.put("/api/discount-rules", headers=admin, json={"staffMaxPercent": 25}).status_code == 200
    assert client.post(f"/api/invoices/{inv['id']}/discount", headers=cashier, json={"amount": big, "reason": "Festival"}).status_code == 200
    client.put("/api/discount-rules", headers=admin, json={"staffMaxPercent": 5})
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(l["action"] == "INVOICE_DISCOUNT" and inv["invoiceNumber"] in l["details"] for l in logs)


def test_new_keys_are_owner_only(client, admin):
    data = client.get("/api/admin/permissions", headers=admin).json()
    keys = {p["key"] for p in data["permissions"]}
    assert {"invoices.void", "discounts.approve"} <= keys
    for preset in data["presets"]:
        assert not {"invoices.void", "discounts.approve"} & set(preset["permissions"])
