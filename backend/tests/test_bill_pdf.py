"""The bill PDF: letterhead, items, totals, stamps, long bills and odd characters."""
import io

from pypdf import PdfReader

from app.database import SessionLocal
from app.models import Invoice
from app.services import bill_pdf

from .test_dues import make_invoice, new_booking


def _pdf(inv_id: str, change=None) -> tuple[bytes, str, int]:
    with SessionLocal() as db:
        inv = db.get(Invoice, inv_id)
        if change:
            change(inv)
            db.flush()
        data = bill_pdf.render(db, inv)
        db.rollback()
    reader = PdfReader(io.BytesIO(data))
    text = "\n".join(page.extract_text() for page in reader.pages)
    return data, text, len(reader.pages)


def _settings(client, admin, **extra):
    body = {"businessName": "Car On Mechanic", "tagline": "Multi-brand car service", "footerLines": ["Bank: HDFC 1234"], **extra}
    assert client.put("/api/bill-settings", headers=admin, json=body).status_code == 200


def test_pdf_has_letterhead_items_and_totals(client, admin):
    _settings(client, admin)
    inv = make_invoice(client, admin, new_booking(client, name="Asha Kulkarni")["id"])
    data, text, _ = _pdf(inv["id"])
    assert data.startswith(b"%PDF")
    for expected in ("Car On Mechanic", "Multi-brand car service", inv["invoiceNumber"], inv["items"][0]["description"],
                     "Asha Kulkarni", "Balance due", "Bank: HDFC 1234", "PAYMENT DUE", "₹"):
        assert expected in text, expected


def test_title_follows_gstin(client, admin):
    _settings(client, admin, gstin="27ABCDE1234F1Z5")
    with_gst = make_invoice(client, admin, new_booking(client)["id"])
    _, text, _ = _pdf(with_gst["id"])
    assert "Tax Invoice" in text and "27ABCDE1234F1Z5" in text

    _settings(client, admin, gstin="")
    old = make_invoice(client, admin, new_booking(client)["id"])
    _, text, _ = _pdf(old["id"], change=lambda inv: setattr(inv, "gstin", "27AAACT2026Q1Z5"))
    assert "Tax Invoice" not in text and "27AAACT2026Q1Z5" not in text and "Bill" in text


def test_paid_and_void_stamps(client, admin):
    inv = make_invoice(client, admin, new_booking(client)["id"])
    paid = client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter", "amount": inv["total"]})
    assert paid.status_code == 200, paid.text
    _, text, _ = _pdf(inv["id"])
    assert "PAID" in text and "PAYMENT DUE" not in text

    other = make_invoice(client, admin, new_booking(client)["id"])
    res = client.post(f"/api/invoices/{other['id']}/void", headers=admin, json={"reason": "Wrong parts on the bill"})
    assert res.status_code == 200, res.text
    _, text, _ = _pdf(other["id"])
    assert "VOID" in text and res.json()["replacement"]["invoiceNumber"] in text and "PAYMENT DUE" not in text


def test_long_bill_spans_pages(client, admin):
    inv = make_invoice(client, admin, new_booking(client)["id"])
    items = [{"description": f"Part number {i} with a fairly long description that has to wrap onto a second line in the table",
              "quantity": 1, "rate": 100, "amount": 100} for i in range(40)]
    _, text, pages = _pdf(inv["id"], change=lambda i: setattr(i, "items", items))
    assert pages >= 2
    assert "Part number 39" in text and "Balance due" in text


def test_odd_characters_do_not_break_pdf(client, admin):
    inv = make_invoice(client, admin, new_booking(client, name="Ravi–Patil 🚗 राम")["id"])
    data, text, _ = _pdf(inv["id"])
    assert data.startswith(b"%PDF") and "Ravi–Patil" in text
