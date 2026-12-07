"""Owner's PDF options: show/hide switches per document and the company's sign and stamp images."""
import base64
import io

from PIL import Image
from pypdf import PdfReader

from app.database import SessionLocal
from app.models import JobCard
from app.services import job_card_pdf

from .test_dues import make_invoice, new_booking
from .test_quotation_pdf import ITEMS
from .test_staff import make_staff


def _text(data: bytes) -> str:
    return "\n".join(p.extract_text() for p in PdfReader(io.BytesIO(data)).pages)


def _images(data: bytes) -> int:
    return sum(len(p.images) for p in PdfReader(io.BytesIO(data)).pages)


def _png(colour=(10, 40, 160, 255), size=(240, 90), fmt="PNG") -> str:
    buf = io.BytesIO()
    Image.new("RGBA" if fmt == "PNG" else "RGB", size, colour if fmt == "PNG" else colour[:3]).save(buf, fmt)
    return f"data:image/{fmt.lower()};base64," + base64.b64encode(buf.getvalue()).decode()


def _save(client, admin, show=None, **extra):
    body = {"businessName": "Car On Mechanic", "signatureText": "For Car On Mechanic", **extra}
    if show is not None:
        body["show"] = show
    res = client.put("/api/bill-settings", headers=admin, json=body)
    assert res.status_code == 200, res.text
    return res.json()


def _quote_pdf(client, admin, notes="Rear pads are fine for now") -> bytes:
    b = new_booking(client, name="Rohit Pawar")
    assert client.put(f"/api/bookings/{b['id']}/quotation", headers=admin, json={"items": ITEMS, "customerNotes": notes}).status_code == 200
    return client.get(f"/api/bookings/{b['id']}/quotation/pdf", headers=admin).content


def test_everything_is_shown_by_default(client, admin):
    s = client.get("/api/bill-settings", headers=admin).json()
    assert all(s["show"]["bill"].values()) and all(s["show"]["jobCard"].values()) and all(s["show"]["quotation"].values())
    assert set(s["show"]["bill"]) == {"qtyRate", "payments", "upi", "warranty", "signature"}
    assert set(s["show"]["jobCard"]) == {"complaint", "findings", "estimate", "signatures"}
    assert set(s["show"]["quotation"]) == {"typeColumn", "notes", "howToApprove", "estimateNote", "signature"}
    assert s["signatureImage"] == "" and s["stampImage"] == ""


def test_quotation_switches_hide_their_parts(client, admin):
    _save(client, admin)
    text = _text(_quote_pdf(client, admin))
    for shown in ("Type", "Parts", "Rear pads are fine for now", "To approve", "is an estimate", "For Car On Mechanic"):
        assert shown in text, shown
    _save(client, admin, show={"quotation": {"typeColumn": False, "notes": False, "howToApprove": False,
                                             "estimateNote": False, "signature": False}})
    text = _text(_quote_pdf(client, admin))
    for hidden in ("Parts", "Rear pads are fine for now", "To approve", "is an estimate", "For Car On Mechanic"):
        assert hidden not in text, hidden
    assert "Front brake pads" in text and "₹3,894" in text


def test_bill_without_qty_rate_and_signature(client, admin):
    _save(client, admin, show={"bill": {"qtyRate": False, "signature": False, "warranty": False}})
    inv = make_invoice(client, admin, new_booking(client)["id"])
    text = _text(client.get(f"/api/invoices/{inv['id']}/pdf", headers=admin).content)
    assert "Qty" not in text and "Rate" not in text and "For Car On Mechanic" not in text and "warranty" not in text
    assert inv["items"][0]["description"] in text and "Amount" in text and "Balance due" in text


def test_job_card_switches(client, admin):
    _save(client, admin, show={"jobCard": {"complaint": False, "findings": False, "estimate": False, "signatures": False}})
    b = new_booking(client)
    jc = client.post(f"/api/bookings/{b['id']}/check-in", headers=admin, json={"technicianId": "tech-1"}).json()["jobCard"]
    with SessionLocal() as db:
        card = db.get(JobCard, jc["id"])
        card.customer_complaint, card.technician_diagnosis = "Noise from the front", "Worn brake pads"
        db.flush()
        text = _text(job_card_pdf.render(db, card))
        db.rollback()
    for hidden in ("Noise from the front", "Worn brake pads", "Estimated", "Customer signature"):
        assert hidden not in text, hidden
    assert jc["workRequired"][0] in text


def test_sign_and_stamp_upload_show_on_pdfs(client, admin):
    _save(client, admin)
    assert _images(_quote_pdf(client, admin)) == 0
    for kind, colour in (("signature", (10, 40, 160, 255)), ("stamp", (160, 20, 20, 255))):
        res = client.put(f"/api/bill-settings/images/{kind}", headers=admin, json={"image": _png(colour)})
        assert res.status_code == 200, res.text
    s = client.get("/api/bill-settings", headers=admin).json()
    assert s["signatureImage"].startswith("data:image/png;base64,") and s["stampImage"].startswith("data:image/png;base64,")
    assert "bill_images" not in client.get("/api/settings").json()  # never public

    assert _images(_quote_pdf(client, admin)) == 2
    inv = make_invoice(client, admin, new_booking(client)["id"])
    assert _images(client.get(f"/api/invoices/{inv['id']}/pdf", headers=admin).content) == 2
    b = new_booking(client)
    jc = client.post(f"/api/bookings/{b['id']}/check-in", headers=admin, json={"technicianId": "tech-1"}).json()["jobCard"]
    assert _images(client.get(f"/api/job-cards/{jc['id']}/pdf", headers=admin).content) == 2

    # Saving the letterhead keeps the images; the signature switch hides them.
    _save(client, admin, show={"quotation": {"signature": False}})
    assert client.get("/api/bill-settings", headers=admin).json()["stampImage"]
    assert _images(_quote_pdf(client, admin)) == 0

    assert client.delete("/api/bill-settings/images/stamp", headers=admin).status_code == 200
    _save(client, admin)
    assert client.get("/api/bill-settings", headers=admin).json()["stampImage"] == ""
    assert _images(_quote_pdf(client, admin)) == 1


def test_jpeg_is_accepted(client, admin):
    res = client.put("/api/bill-settings/images/signature", headers=admin, json={"image": _png(fmt="JPEG")})
    assert res.status_code == 200, res.text
    assert client.get("/api/bill-settings", headers=admin).json()["signatureImage"].startswith("data:image/png;base64,")


def test_bad_images_are_refused(client, admin):
    put = lambda kind, image: client.put(f"/api/bill-settings/images/{kind}", headers=admin, json={"image": image})
    assert put("signature", "data:image/png;base64," + base64.b64encode(b"not an image").decode()).status_code == 422
    assert put("signature", "hello").status_code == 422
    assert put("logo", _png()).status_code == 422
    big = "data:image/png;base64," + base64.b64encode(b"\x89PNG" + b"0" * 600_000).decode()
    assert put("stamp", big).status_code == 422
    gif = io.BytesIO()
    Image.new("RGB", (20, 20)).save(gif, "GIF")
    assert put("stamp", "data:image/gif;base64," + base64.b64encode(gif.getvalue()).decode()).status_code == 422


def test_only_bills_setup_can_upload(client, admin):
    clerk = make_staff(client, admin, "viewer.sign@example.com", permissions=["invoices.view"])
    assert client.put("/api/bill-settings/images/signature", headers=clerk, json={"image": _png()}).status_code == 403
    assert client.delete("/api/bill-settings/images/signature", headers=clerk).status_code == 403
