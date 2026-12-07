"""The owner's bill letterhead, footer and GSTIN (bills.setup)."""
from .test_dues import make_invoice, new_booking
from .test_staff import make_staff


def _brand(client) -> dict:
    return client.get("/api/settings").json()["brand_info"]


def test_defaults_come_from_brand_info(client, admin):
    res = client.get("/api/bill-settings", headers=admin)
    assert res.status_code == 200, res.text
    data = res.json()
    assert data["businessName"] == _brand(client)["name"]
    assert data["gstin"] == "" and data["footerLines"] == [] and data["signatureText"] == ""


def test_owner_saves_and_new_bill_stores_gstin(client, admin):
    res = client.put("/api/bill-settings", headers=admin, json={
        "businessName": "Car On Mechanic", "tagline": "Multi-brand car service", "address": "Baner, Pune",
        "phone": "+91 88099 47889", "email": "hello@example.com", "website": "https://example.com",
        "gstin": " 27abcde1234f1z5 ", "footerLines": ["Thank you for your visit"], "signatureText": "Authorised signatory",
    })
    assert res.status_code == 200, res.text
    assert res.json()["gstin"] == "27ABCDE1234F1Z5"
    assert client.get("/api/bill-settings", headers=admin).json()["footerLines"] == ["Thank you for your visit"]
    inv = make_invoice(client, admin, new_booking(client)["id"])
    assert inv["gstin"] == "27ABCDE1234F1Z5"


def test_bad_gstin_rejected(client, admin):
    res = client.put("/api/bill-settings", headers=admin, json={"businessName": "Car On Mechanic", "gstin": "12345"})
    assert res.status_code == 422


def test_too_many_footer_lines_rejected(client, admin):
    res = client.put("/api/bill-settings", headers=admin, json={"businessName": "X", "footerLines": ["a"] * 7})
    assert res.status_code == 422


def test_needs_bills_setup(client, admin):
    cashier = make_staff(client, admin, "cashier.letterhead@example.com", permissions=["invoices.manage", "invoices.view"])
    assert client.get("/api/bill-settings", headers=cashier).status_code == 200
    assert client.put("/api/bill-settings", headers=cashier, json={"businessName": "Mine now"}).status_code == 403
    nobody = make_staff(client, admin, "nobody.letterhead@example.com")
    assert client.get("/api/bill-settings", headers=nobody).status_code == 403


def test_no_gstin_means_none_on_new_bill(client, admin):
    assert client.put("/api/bill-settings", headers=admin, json={"businessName": "Car On Mechanic", "gstin": ""}).status_code == 200
    inv = make_invoice(client, admin, new_booking(client)["id"])
    assert inv.get("gstin") is None


def test_made_up_gstin_never_on_new_bills(client, admin):
    inv = make_invoice(client, admin, new_booking(client)["id"])
    assert inv.get("gstin") != "27AAACT2026Q1Z5"
