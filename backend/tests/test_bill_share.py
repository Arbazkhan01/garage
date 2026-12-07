"""Bill PDF download and the secret share link (works without login, can be renewed)."""
import io

from pypdf import PdfReader

from .conftest import login
from .test_dues import make_invoice, new_booking
from .test_staff import make_staff


def _text(data: bytes) -> str:
    return "\n".join(p.extract_text() for p in PdfReader(io.BytesIO(data)).pages)


def _own_bill(client, admin):
    """A bill booked by the demo customer vikram@ (so they own it)."""
    b = new_booking(client, email="vikram@torqx.com")
    return make_invoice(client, admin, b["id"])


def test_customer_and_staff_download_pdf(client, admin, customer):
    inv = _own_bill(client, admin)
    for headers in (customer, admin):
        res = client.get(f"/api/invoices/{inv['id']}/pdf", headers=headers)
        assert res.status_code == 200, res.text
        assert res.content.startswith(b"%PDF")
        assert res.headers["content-type"] == "application/pdf"
        assert res.headers["content-disposition"].startswith("attachment") and f"{inv['invoiceNumber']}.pdf" in res.headers["content-disposition"]


def test_pdf_refused_for_other_customer(client, admin, customer):
    other = make_invoice(client, admin, new_booking(client, email="someone.else@example.com")["id"])
    assert client.get(f"/api/invoices/{other['id']}/pdf", headers=customer).status_code == 403
    nobody = make_staff(client, admin, "nobody.pdf@example.com")
    assert client.get(f"/api/invoices/{other['id']}/pdf", headers=nobody).status_code == 403
    assert client.get(f"/api/invoices/{other['id']}/pdf").status_code == 401


def test_share_link_opens_without_login_and_is_stable(client, admin, customer):
    inv = _own_bill(client, admin)
    first = client.post(f"/api/invoices/{inv['id']}/share-link", headers=customer)
    assert first.status_code == 200, first.text
    token = first.json()["token"]
    assert len(token) >= 30
    assert client.post(f"/api/invoices/{inv['id']}/share-link", headers=admin).json()["token"] == token

    res = client.get(f"/api/bills/{token}")
    assert res.status_code == 200 and res.content.startswith(b"%PDF")
    assert res.headers["content-disposition"].startswith("inline")
    assert res.headers["x-robots-tag"] == "noindex" and res.headers["cache-control"] == "no-store"
    assert inv["invoiceNumber"] in _text(res.content)


def test_share_link_refused_for_other_customer(client, admin, customer):
    other = make_invoice(client, admin, new_booking(client, email="third.person@example.com")["id"])
    assert client.post(f"/api/invoices/{other['id']}/share-link", headers=customer).status_code == 403


def test_renew_kills_old_link(client, admin):
    inv = make_invoice(client, admin, new_booking(client)["id"])
    old = client.post(f"/api/invoices/{inv['id']}/share-link", headers=admin).json()["token"]
    viewer = make_staff(client, admin, "viewer.renew@example.com", permissions=["invoices.view"])
    assert client.post(f"/api/invoices/{inv['id']}/share-link/renew", headers=viewer).status_code == 403

    res = client.post(f"/api/invoices/{inv['id']}/share-link/renew", headers=admin)
    assert res.status_code == 200, res.text
    new = res.json()["token"]
    assert new != old
    assert client.get(f"/api/bills/{old}").status_code == 404
    assert client.get(f"/api/bills/{new}").status_code == 200
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(l["action"] == "RENEW_BILL_LINK" and inv["invoiceNumber"] in l["details"] for l in logs)


def test_unknown_token_404(client):
    assert client.get("/api/bills/nope").status_code == 404


def test_token_not_in_invoice_lists_for_other_staff_views(client, admin, customer):
    """The token is a secret: the customer sees it only on their own bills (they may share those)."""
    inv = _own_bill(client, admin)
    client.post(f"/api/invoices/{inv['id']}/share-link", headers=admin)
    mine = client.get("/api/invoices", headers=customer).json()
    assert all("shareToken" not in i for i in mine)


def test_void_bill_link_shows_void(client, admin):
    inv = make_invoice(client, admin, new_booking(client)["id"])
    token = client.post(f"/api/invoices/{inv['id']}/share-link", headers=admin).json()["token"]
    assert client.post(f"/api/invoices/{inv['id']}/void", headers=admin, json={"reason": "Wrong labour hours"}).status_code == 200
    res = client.get(f"/api/bills/{token}")
    assert res.status_code == 200 and "VOID" in _text(res.content)
