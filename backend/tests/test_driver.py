"""Driver accounts: assigned from the team list, see only their own pickups/drops, move them forward step by step."""
import re

from app.main import app

from .conftest import login
from .test_staff import make_staff

DRIVER_STEPS = ["DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP"]


def _new_request(client, admin) -> str:
    """A fresh pickup request on a booking that has none yet."""
    taken = {r["bookingId"] for r in client.get("/api/pickup-drop", headers=admin).json()}
    booking = next(b for b in client.get("/api/bookings", headers=admin).json() if b["id"] not in taken)
    res = client.post("/api/pickup-drop", headers=admin, json={
        "bookingId": booking["id"], "pickupAddress": "12 Baner Road, Pune", "dropAddress": "12 Baner Road, Pune",
        "date": "2026-12-10", "time": "10:00 AM"})
    assert res.status_code == 201, res.text
    return res.json()["id"]


def _driver_id(client, headers) -> str:
    return client.get("/api/auth/me", headers=headers).json()["id"]


def test_seeded_demo_driver_sees_only_their_tasks(client):
    driver = login(client, "ramesh@torqx.com")
    tasks = client.get("/api/driver/tasks", headers=driver).json()
    assert {t["id"] for t in tasks} == {"PUD-001", "PUD-003"}
    task = tasks[0]
    # what a driver needs, and nothing about money or email
    assert {"customerName", "customerPhone", "pickupAddress", "dropAddress", "vehicleInfo", "date", "time", "status"} <= set(task)
    assert not {"customerEmail", "priceBreakdown", "grandTotal"} & set(task)


def test_assign_from_team_list_and_full_driver_flow(client, admin, customer):
    driver = make_staff(client, admin, "driver.one@example.com", role="driver", name="Dilip Driver", phone="+91 90000 77777")
    did = _driver_id(client, driver)
    drivers = client.get("/api/drivers", headers=admin).json()
    assert any(d["id"] == did and d["name"] == "Dilip Driver" for d in drivers)

    rid = _new_request(client, admin)
    res = client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverUserId": did})
    assert res.status_code == 200, res.text
    assert res.json()["driverName"] == "Dilip Driver" and res.json()["driverPhone"] == "+91 90000 77777"
    assert res.json()["status"] == "DRIVER_ASSIGNED"
    assert any("assigned" in n["title"].lower() for n in client.get("/api/notifications", headers=driver).json())

    task = next(t for t in client.get("/api/driver/tasks", headers=driver).json() if t["id"] == rid)
    assert task["nextStatus"] == "DRIVER_EN_ROUTE"
    for step in DRIVER_STEPS:
        res = client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": step})
        assert res.status_code == 200, (step, res.text)
        assert res.json()["status"] == step
    # the workshop, not the driver, decides the car is ready to go back
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "READY_FOR_DROP"}).status_code == 409
    task = next(t for t in client.get("/api/driver/tasks", headers=driver).json() if t["id"] == rid)
    assert task["nextStatus"] is None and task["waitingFor"] == "workshop"

    assert client.post(f"/api/pickup-drop/{rid}/status", headers=admin, json={"status": "READY_FOR_DROP"}).status_code == 200
    # the car goes back only with its bill settled (udhaar rules: tests/test_udhaar.py)
    booking_id = client.get(f"/api/pickup-drop/{rid}", headers=admin).json()["bookingId"]
    inv = client.post(f"/api/invoices/from-booking/{booking_id}", headers=admin).json()
    client.post(f"/api/invoices/{inv['id']}/pay", headers=admin, json={"method": "Cash at Counter"})
    res = client.post(f"/api/driver/tasks/{rid}/advance", headers=driver, json={"status": "DELIVERED", "note": "Keys handed over"})
    assert res.status_code == 200 and res.json()["status"] == "DELIVERED"
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(log["action"] == "PICKUP_STATUS" and log["userName"] == "Dilip Driver" for log in logs)


def test_driver_cannot_skip_steps_or_touch_other_tasks(client, admin):
    mine = make_staff(client, admin, "driver.two@example.com", role="driver", name="Two")
    other = make_staff(client, admin, "driver.three@example.com", role="driver", name="Three")
    rid = _new_request(client, admin)
    client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverUserId": _driver_id(client, mine)})

    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=mine, json={"status": "AT_WORKSHOP"}).status_code == 409
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=other, json={"status": "DRIVER_EN_ROUTE"}).status_code == 404
    assert rid not in {t["id"] for t in client.get("/api/driver/tasks", headers=other).json()}

    # reassigning moves the task to the new driver
    client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverUserId": _driver_id(client, other)})
    assert rid not in {t["id"] for t in client.get("/api/driver/tasks", headers=mine).json()}
    assert client.post(f"/api/driver/tasks/{rid}/advance", headers=other, json={"status": "DRIVER_EN_ROUTE"}).status_code == 200


def test_only_active_driver_accounts_can_be_assigned(client, admin, tech):
    rid = _new_request(client, admin)
    tech_id = client.get("/api/auth/me", headers=tech).json()["id"]
    assert client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverUserId": tech_id}).status_code == 422

    gone = make_staff(client, admin, "driver.gone@example.com", role="driver", name="Gone")
    gid = _driver_id(client, gone)
    client.patch(f"/api/admin/staff/{gid}", headers=admin, json={"isActive": False})
    assert client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverUserId": gid}).status_code == 422
    assert gid not in {d["id"] for d in client.get("/api/drivers", headers=admin).json()}

    # an outside driver (not on the team) can still be typed in by name
    res = client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverName": "Hired Cab", "driverPhone": "+91 90000 88888"})
    assert res.status_code == 200 and res.json().get("driverUserId") is None
    assert client.post(f"/api/pickup-drop/{rid}/assign-driver", headers=admin, json={"driverName": "No Phone"}).status_code == 422


def test_driver_is_denied_everywhere_else(client, admin):
    headers = make_staff(client, admin, "driver.locked@example.com", role="driver", name="Locked")
    allowed = {
        ("GET", "/api/health"), ("GET", "/api/auth/me"), ("PATCH", "/api/auth/me"), ("POST", "/api/auth/change-password"),
        ("GET", "/api/notifications"), ("GET", "/api/notifications/unread-count"), ("POST", "/api/notifications/read-all"),
        ("GET", "/api/vehicles"), ("GET", "/api/service-history"),
        ("GET", "/api/services"), ("GET", "/api/addons"), ("GET", "/api/vehicle-brands"), ("GET", "/api/packages"),
        ("GET", "/api/offers"), ("GET", "/api/coupons"), ("GET", "/api/reviews"), ("GET", "/api/settings"),
        ("GET", "/api/bookings/availability"), ("GET", "/api/driver/tasks"), ("GET", "/api/payments/config"),
    }
    leaks = []
    for template, operations in app.openapi()["paths"].items():
        for method in operations:
            method = method.upper()
            if (method, template) in allowed:
                continue
            res = client.request(method, re.sub(r"\{[^}]+\}", "x", template), headers=headers, json={})
            if 200 <= res.status_code < 300:
                leaks.append(f"{method} {template} -> {res.status_code}")
    assert leaks == [], leaks


def test_driver_endpoints_are_drivers_only(client, admin, tech, customer):
    for headers in (admin, tech, customer):
        assert client.get("/api/driver/tasks", headers=headers).status_code == 403
    for headers in (tech, customer):
        assert client.get("/api/drivers", headers=headers).status_code == 403
