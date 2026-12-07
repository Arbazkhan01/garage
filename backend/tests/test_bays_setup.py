"""Workshop setup (workshop.setup): add, rename and retire service bays. Bays change booking capacity."""
from datetime import date, timedelta

from .test_staff import make_staff

DAY = (date.today() + timedelta(days=15)).isoformat()


def _book(client, slot, reg, day=DAY):
    sid = next(s for s in client.get("/api/services").json() if not s.get("isInspectionDependent"))["id"]
    res = client.post("/api/bookings", json={
        "customerName": "Bay Test", "customerPhone": "+91 98111 22222", "vehicleBrand": "Honda", "vehicleModel": "City",
        "serviceId": sid, "serviceDate": day, "serviceTime": slot, "vehicleRegNumber": reg,
    })
    return res


def _capacity(client, slot, day=DAY):
    return client.get("/api/bookings/availability", params={"date": day, "slots": slot}).json()[slot]


def test_add_bay_raises_capacity(client, admin):
    slot = "08:00 AM - 09:00 AM"
    before = _capacity(client, slot)["availableCount"]
    res = client.post("/api/bays", headers=admin, json={"name": "Bay 07", "type": "Mechanical"})
    assert res.status_code == 201, res.text
    assert res.json()["active"] is True and res.json()["status"] == "empty"
    assert _capacity(client, slot)["availableCount"] == before + 1

    assert client.post("/api/bays", headers=admin, json={"name": "bay 07", "type": "Mechanical"}).status_code == 409
    assert client.post("/api/bays", headers=admin, json={"name": " ", "type": "Mechanical"}).status_code == 422
    assert client.post("/api/bays", headers=admin, json={"name": "Bay X", "type": "Spaceship"}).status_code == 422
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(l["action"] == "ADD_BAY" and "Bay 07" in l["details"] for l in logs)


def test_rename_moves_bookings_with_it(client, admin):
    bay = client.post("/api/bays", headers=admin, json={"name": "Bay Rename", "type": "Detailing"}).json()
    slot = "08:30 AM - 09:30 AM"
    booking = _book(client, slot, "MH 12 RN 0001").json()
    client.post(f"/api/bookings/{booking['id']}/assign", headers=admin, json={"bayNumber": "Bay Rename"})

    res = client.put(f"/api/bays/{bay['id']}", headers=admin, json={"name": "Bay Wash", "type": "Detailing"})
    assert res.status_code == 200, res.text
    assert res.json()["name"] == "Bay Wash"
    assert client.get(f"/api/bookings/{booking['id']}", headers=admin).json()["bayNumber"] == "Bay Wash"

    other = client.get("/api/bays", headers=admin).json()[0]
    assert client.put(f"/api/bays/{bay['id']}", headers=admin, json={"name": other["name"]}).status_code == 409
    assert client.put("/api/bays/nope", headers=admin, json={"name": "Z"}).status_code == 404


def test_retire_moves_upcoming_bookings_and_lowers_capacity(client, admin):
    bay = client.post("/api/bays", headers=admin, json={"name": "Bay Retire", "type": "Mechanical"}).json()
    slot = "07:00 AM - 08:00 AM"
    booking = _book(client, slot, "MH 12 RT 0001").json()
    client.post(f"/api/bookings/{booking['id']}/assign", headers=admin, json={"bayNumber": "Bay Retire"})
    total = _capacity(client, slot)["availableCount"]

    res = client.post(f"/api/bays/{bay['id']}/retire", headers=admin)
    assert res.status_code == 200, res.text
    assert res.json()["active"] is False
    moved = client.get(f"/api/bookings/{booking['id']}", headers=admin).json()["bayNumber"]
    assert moved and moved != "Bay Retire"
    assert _capacity(client, slot)["availableCount"] == total - 1

    # A retired bay can't be given to a booking.
    res = client.post(f"/api/bookings/{booking['id']}/assign", headers=admin, json={"bayNumber": "Bay Retire"})
    assert res.status_code == 400 and "retired" in res.json()["detail"]

    assert client.post(f"/api/bays/{bay['id']}/restore", headers=admin).status_code == 200
    assert _capacity(client, slot)["availableCount"] == total


def test_cannot_retire_a_bay_with_a_car_in_it(client, admin):
    bay = client.post("/api/bays", headers=admin, json={"name": "Bay Busy", "type": "Mechanical"}).json()
    booking = _book(client, "06:00 PM - 07:00 PM", "MH 12 BB 0001").json()
    r = client.post(f"/api/bookings/{booking['id']}/check-in", headers=admin, json={"technicianId": "tech-1", "bayNumber": "Bay Busy"})
    assert r.status_code in (200, 201), r.text
    res = client.post(f"/api/bays/{bay['id']}/retire", headers=admin)
    assert res.status_code == 409 and "Bay Busy" in res.json()["detail"]


def test_cannot_retire_when_slot_would_overflow(client, admin):
    """Retiring needs a free bay for every upcoming booking in it; otherwise nothing changes."""
    day = (date.today() + timedelta(days=16)).isoformat()
    slot = "05:00 AM - 06:00 AM"
    active = [b for b in client.get("/api/bays", headers=admin).json() if b.get("active", True)]
    for i in range(len(active)):
        assert _book(client, slot, f"MH 12 FL {i:04d}", day=day).status_code == 201
    assert _capacity(client, slot, day)["isFull"] is True
    full_bay = next(b for b in active if b["status"] != "occupied")
    res = client.post(f"/api/bays/{full_bay['id']}/retire", headers=admin)
    assert res.status_code == 409, res.text
    assert next(b for b in client.get("/api/bays", headers=admin).json() if b["id"] == full_bay["id"])["active"] is True


def test_only_workshop_setup(client, admin, tech, customer):
    manager = make_staff(client, admin, "floor.manager@example.com", permissions=["workshop.manage", "bookings.manage"])
    bay = client.get("/api/bays", headers=admin).json()[0]
    for headers in (tech, customer, manager, {}):
        assert client.post("/api/bays", headers=headers, json={"name": "Sneaky", "type": "Mechanical"}).status_code in (401, 403)
        assert client.put(f"/api/bays/{bay['id']}", headers=headers, json={"name": "Sneaky"}).status_code in (401, 403)
        assert client.post(f"/api/bays/{bay['id']}/retire", headers=headers).status_code in (401, 403)
    setup = make_staff(client, admin, "setup@example.com", permissions=["workshop.setup"])
    assert client.post("/api/bays", headers=setup, json={"name": "Bay Setup", "type": "Inspection Lift"}).status_code == 201
