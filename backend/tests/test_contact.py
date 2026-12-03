from tests.conftest import login

MSG = {"name": "Asha Patil", "phone": "+91 98220 11223", "message": "Brake noise on my Swift, need a check-up."}


def test_guest_message_reaches_admin(client, admin):
    res = client.post("/api/contact", json=MSG)
    assert res.status_code == 201, res.text
    msg_id = res.json()["id"]

    rows = client.get("/api/contact", headers=admin).json()
    row = next(r for r in rows if r["id"] == msg_id)
    assert row["name"] == "Asha Patil" and row["status"] == "new" and "createdAt" in row

    notes = client.get("/api/notifications", headers=admin).json()
    assert any(n["title"] == "New enquiry from Asha Patil" for n in notes)

    res = client.patch(f"/api/contact/{msg_id}", json={"status": "contacted"}, headers=admin)
    assert res.status_code == 200 and res.json()["status"] == "contacted"
    assert client.patch(f"/api/contact/{msg_id}", json={"status": "bogus"}, headers=admin).status_code == 422


def test_only_admins_can_read_messages(client, customer, tech):
    assert client.get("/api/contact").status_code == 401
    assert client.get("/api/contact", headers=customer).status_code == 403
    assert client.get("/api/contact", headers=tech).status_code == 403


def test_validation(client):
    assert client.post("/api/contact", json={**MSG, "phone": "12345"}).status_code == 422
    assert client.post("/api/contact", json={**MSG, "message": "hi"}).status_code == 422
    assert client.post("/api/contact", json={**MSG, "email": "not-an-email"}).status_code == 422
    assert client.post("/api/contact", json={**MSG, "email": "Asha@Example.com"}).status_code == 201


def test_honeypot_is_dropped(client, admin):
    before = len(client.get("/api/contact", headers=admin).json())
    res = client.post("/api/contact", json={**MSG, "website": "http://spam.example"})
    assert res.status_code == 201 and "id" not in res.json()
    assert len(client.get("/api/contact", headers=admin).json()) == before


def test_contact_is_rate_limited(client):
    codes = [client.post("/api/contact", json=MSG).status_code for _ in range(6)]
    assert codes == [201] * 5 + [429]
