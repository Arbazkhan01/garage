"""Job card PDF: the customer's vehicle receipt (download, secret share link, renew)."""
import io

from pypdf import PdfReader

from .test_dues import new_booking
from .test_staff import make_staff


def _text(data: bytes) -> str:
    return "\n".join(p.extract_text() for p in PdfReader(io.BytesIO(data)).pages)


def _job_card(client, admin, email=None) -> dict:
    b = new_booking(client, name="Meera Joshi", email=email)
    res = client.post(f"/api/bookings/{b['id']}/check-in", headers=admin, json={"technicianId": "tech-1"})
    assert res.status_code == 200, res.text
    return res.json()["jobCard"]


def test_receipt_pdf_has_letterhead_car_work_and_signatures(client, admin):
    assert client.put("/api/bill-settings", headers=admin, json={
        "businessName": "Car On Mechanic", "tagline": "Multi-brand car service", "footerLines": ["Open 9 to 8, all days"]}).status_code == 200
    jc = _job_card(client, admin)
    res = client.get(f"/api/job-cards/{jc['id']}/pdf", headers=admin)
    assert res.status_code == 200, res.text
    assert res.content.startswith(b"%PDF") and res.headers["content-type"] == "application/pdf"
    assert res.headers["content-disposition"].startswith("attachment") and f"{jc['jobCardNumber']}.pdf" in res.headers["content-disposition"]
    text = _text(res.content)
    for expected in ("Car On Mechanic", "Multi-brand car service", "Vehicle Receipt", jc["jobCardNumber"], "Meera Joshi",
                     jc["vehicleRegNumber"], jc["workRequired"][0], "Estimated", "Customer signature", "Open 9 to 8, all days"):
        assert expected in text, expected


def test_receipt_lists_parts_labour_and_pending_extra_work(client, admin):
    jc = _job_card(client, admin)
    assert client.post(f"/api/job-cards/{jc['id']}/labour", headers=admin,
                       json={"description": "Brake pad replacement", "hours": 1.5, "ratePerHour": 1000}).status_code == 201
    res = client.post(f"/api/job-cards/{jc['id']}/additional-work", headers=admin,
                      json={"description": "Replace wiper blades", "partsCost": 600, "labourCost": 200})
    assert res.status_code == 201, res.text
    text = _text(client.get(f"/api/job-cards/{jc['id']}/pdf", headers=admin).content)
    assert "Brake pad replacement" in text and "₹1,500" in text
    assert "Replace wiper blades" in text and "Waiting for your approval" in text


def test_customer_downloads_own_receipt_only(client, admin, customer):
    mine = _job_card(client, admin, email="vikram@torqx.com")
    assert client.get(f"/api/job-cards/{mine['id']}/pdf", headers=customer).status_code == 200
    other = _job_card(client, admin, email="not.vikram@example.com")
    assert client.get(f"/api/job-cards/{other['id']}/pdf", headers=customer).status_code == 403
    nobody = make_staff(client, admin, "nobody.jcpdf@example.com")
    assert client.get(f"/api/job-cards/{other['id']}/pdf", headers=nobody).status_code == 403
    assert client.get(f"/api/job-cards/{other['id']}/pdf").status_code == 401


def test_share_link_opens_without_login_and_renew_kills_it(client, admin, customer):
    jc = _job_card(client, admin, email="vikram@torqx.com")
    token = client.post(f"/api/job-cards/{jc['id']}/share-link", headers=customer).json()["token"]
    assert len(token) >= 30
    assert client.post(f"/api/job-cards/{jc['id']}/share-link", headers=admin).json()["token"] == token
    res = client.get(f"/api/job-card-receipts/{token}")
    assert res.status_code == 200 and res.content.startswith(b"%PDF")
    assert res.headers["content-disposition"].startswith("inline") and res.headers["x-robots-tag"] == "noindex"

    assert client.post(f"/api/job-cards/{jc['id']}/share-link/renew", headers=customer).status_code == 403
    new = client.post(f"/api/job-cards/{jc['id']}/share-link/renew", headers=admin).json()["token"]
    assert new != token
    assert client.get(f"/api/job-card-receipts/{token}").status_code == 404
    assert client.get(f"/api/job-card-receipts/{new}").status_code == 200
    assert client.get("/api/job-card-receipts/nope").status_code == 404


def test_share_token_never_in_job_card_json(client, admin):
    jc = _job_card(client, admin)
    client.post(f"/api/job-cards/{jc['id']}/share-link", headers=admin)
    assert "shareToken" not in client.get(f"/api/job-cards/{jc['id']}", headers=admin).json()
    assert all("shareToken" not in j for j in client.get("/api/job-cards", headers=admin).json())
