"""Quotation PDF: download, status stamp, secret share link, renew."""
import io

from pypdf import PdfReader

from .test_dues import new_booking
from .test_staff import make_staff

ITEMS = [{"name": "Front brake pads", "type": "parts", "cost": 2400}, {"name": "Brake service labour", "type": "labour", "cost": 900}]


def _text(data: bytes) -> str:
    return "\n".join(p.extract_text() for p in PdfReader(io.BytesIO(data)).pages)


def _quote(client, admin, email=None, notes=None) -> tuple[dict, dict]:
    b = new_booking(client, name="Rohit Pawar", email=email)
    res = client.put(f"/api/bookings/{b['id']}/quotation", headers=admin, json={"items": ITEMS, "customerNotes": notes})
    assert res.status_code == 200, res.text
    return b, res.json()


def test_quotation_pdf_has_items_totals_and_how_to_approve(client, admin):
    assert client.put("/api/bill-settings", headers=admin, json={"businessName": "Car On Mechanic", "footerLines": ["Prices valid for 7 days"]}).status_code == 200
    b, q = _quote(client, admin, notes="Rear pads are fine for now")
    res = client.get(f"/api/bookings/{b['id']}/quotation/pdf", headers=admin)
    assert res.status_code == 200, res.text
    assert res.content.startswith(b"%PDF") and res.headers["content-type"] == "application/pdf"
    assert res.headers["content-disposition"].startswith("attachment") and f"{q['quotationNumber']}.pdf" in res.headers["content-disposition"]
    text = _text(res.content)
    for expected in ("Car On Mechanic", "Quotation", q["quotationNumber"], "Rohit Pawar", "Front brake pads", "Parts",
                     "Brake service labour", "Labour", "₹2,400", "GST 18%", "₹3,894", "Rear pads are fine for now",
                     "AWAITING APPROVAL", f"/service/{b['id']}", "Prices valid for 7 days"):
        assert expected in text, expected


def test_approved_quotation_says_approved(client, admin):
    b, _ = _quote(client, admin)
    assert client.post(f"/api/bookings/{b['id']}/quotation/respond", headers=admin, json={"status": "approved"}).status_code == 200
    text = _text(client.get(f"/api/bookings/{b['id']}/quotation/pdf", headers=admin).content)
    assert "APPROVED" in text and "AWAITING APPROVAL" not in text


def test_no_quotation_yet_is_404(client, admin):
    b = new_booking(client)
    assert client.get(f"/api/bookings/{b['id']}/quotation/pdf", headers=admin).status_code == 404
    assert client.post(f"/api/bookings/{b['id']}/quotation/share-link", headers=admin).status_code == 404


def test_customer_gets_own_quotation_only(client, admin, customer):
    mine, _ = _quote(client, admin, email="vikram@torqx.com")
    assert client.get(f"/api/bookings/{mine['id']}/quotation/pdf", headers=customer).status_code == 200
    other, _ = _quote(client, admin, email="not.vikram.q@example.com")
    assert client.get(f"/api/bookings/{other['id']}/quotation/pdf", headers=customer).status_code == 403
    nobody = make_staff(client, admin, "nobody.qpdf@example.com")
    assert client.get(f"/api/bookings/{other['id']}/quotation/pdf", headers=nobody).status_code == 403


def test_share_link_opens_without_login_and_renew_kills_it(client, admin, customer):
    b, _ = _quote(client, admin, email="vikram@torqx.com")
    token = client.post(f"/api/bookings/{b['id']}/quotation/share-link", headers=customer).json()["token"]
    assert len(token) >= 30
    assert client.post(f"/api/bookings/{b['id']}/quotation/share-link", headers=admin).json()["token"] == token
    res = client.get(f"/api/quotations/{token}")
    assert res.status_code == 200 and res.content.startswith(b"%PDF")
    assert res.headers["content-disposition"].startswith("inline") and res.headers["x-robots-tag"] == "noindex"

    assert client.post(f"/api/bookings/{b['id']}/quotation/share-link/renew", headers=customer).status_code == 403
    new = client.post(f"/api/bookings/{b['id']}/quotation/share-link/renew", headers=admin).json()["token"]
    assert new != token
    assert client.get(f"/api/quotations/{token}").status_code == 404
    assert client.get(f"/api/quotations/{new}").status_code == 200
    assert client.get("/api/quotations/nope").status_code == 404
    assert "shareToken" not in client.get(f"/api/bookings/{b['id']}/quotation", headers=admin).json()
