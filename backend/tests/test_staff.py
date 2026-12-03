"""Staff accounts (owner-managed) and granular permissions."""
import re

from app.main import app

from .conftest import login

TEMP = "TempPass#123"
NEW = "MyOwnPass#456"


def make_staff(client, admin, email, role="staff", permissions=(), **extra) -> dict:
    """Create an account as the owner, log in, set an own password; returns auth headers."""
    res = client.post("/api/admin/staff", headers=admin, json={
        "name": extra.pop("name", "Staff Person"), "email": email, "phone": extra.pop("phone", "+91 90000 22222"),
        "role": role, "permissions": list(permissions), "password": TEMP, **extra,
    })
    assert res.status_code == 201, res.text
    headers = login(client, email, TEMP)
    assert client.post("/api/auth/change-password", headers=headers,
                       json={"currentPassword": TEMP, "newPassword": NEW}).status_code == 200
    return login(client, email, NEW)


# ------------------------------------------------------------------ owner-only management
def test_only_owner_can_manage_staff(client, admin, tech, customer):
    manager = make_staff(client, admin, "manager.all@example.com", permissions=[
        "bookings.manage", "jobcards.manage", "pickup.manage", "enquiries.manage", "inventory.manage",
        "invoices.manage", "pricing.manage", "coupons.manage", "reviews.manage", "workshop.manage",
        "reports.view", "audit.view"])
    for headers in (manager, tech, customer):
        assert client.get("/api/admin/staff", headers=headers).status_code == 403
        assert client.post("/api/admin/staff", headers=headers, json={
            "name": "X", "email": "x@example.com", "phone": "+91 90000 00001", "role": "admin",
            "permissions": [], "password": TEMP}).status_code == 403
    assert client.put("/api/settings", headers=manager, json={"x": 1}).status_code == 403

    listing = client.get("/api/admin/staff", headers=admin).json()
    emails = {u["email"] for u in listing}
    assert {"admin@torqx.com", "rahul@torqx.com", "manager.all@example.com"} <= emails
    assert "vikram@torqx.com" not in emails  # customers are not staff
    assert all("passwordHash" not in u and "tokenVersion" not in u for u in listing)


def test_create_validates_input(client, admin):
    base = {"name": "Val", "phone": "+91 90000 33333", "password": TEMP, "permissions": []}
    assert client.post("/api/admin/staff", headers=admin, json={**base, "email": "v1@example.com", "role": "customer"}).status_code == 422
    assert client.post("/api/admin/staff", headers=admin, json={
        **base, "email": "v2@example.com", "role": "staff", "permissions": ["root.everything"]}).status_code == 422
    assert client.post("/api/admin/staff", headers=admin, json={**base, "email": "v3@example.com", "role": "staff", "password": "short"}).status_code == 422
    # an email that already belongs to a customer is refused, not silently promoted
    res = client.post("/api/admin/staff", headers=admin, json={**base, "email": "VIKRAM@torqx.com", "role": "staff"})
    assert res.status_code == 409


def test_new_account_must_change_password_first(client, admin):
    client.post("/api/admin/staff", headers=admin, json={
        "name": "Fresh", "email": "fresh@example.com", "phone": "+91 90000 44444", "role": "staff",
        "permissions": ["bookings.manage"], "password": TEMP})
    headers = login(client, "fresh@example.com", TEMP)
    me = client.get("/api/auth/me", headers=headers).json()
    assert me["mustChangePassword"] is True
    blocked = client.get("/api/bookings", headers=headers)
    assert blocked.status_code == 403 and "password" in blocked.json()["detail"].lower()

    res = client.post("/api/auth/change-password", headers=headers, json={"currentPassword": TEMP, "newPassword": NEW})
    assert res.status_code == 200
    fresh_headers = {"Authorization": f"Bearer {res.json()['accessToken']}"}
    assert client.get("/api/auth/me", headers=fresh_headers).json()["mustChangePassword"] is False
    assert client.get("/api/bookings", headers=fresh_headers).status_code == 200


def test_technician_account_gets_a_technician_profile(client, admin):
    make_staff(client, admin, "new.tech@example.com", role="technician", name="Nikhil Tech", specialization="AC & electrics")
    techs = client.get("/api/technicians", headers=admin).json()
    mine = [t for t in techs if t["name"] == "Nikhil Tech"]
    assert len(mine) == 1 and mine[0]["specialization"] == "AC & electrics" and mine[0]["userId"]


def test_owner_cannot_lock_themselves_out(client, admin):
    me = client.get("/api/auth/me", headers=admin).json()
    assert client.patch(f"/api/admin/staff/{me['id']}", headers=admin, json={"isActive": False}).status_code == 400
    assert client.patch(f"/api/admin/staff/{me['id']}", headers=admin, json={"role": "staff"}).status_code == 400
    # name/phone edits on yourself are fine
    assert client.patch(f"/api/admin/staff/{me['id']}", headers=admin, json={"phone": "+91 98765 43210"}).status_code == 200


def test_last_active_admin_is_protected(client, admin):
    second = make_staff(client, admin, "coowner@example.com", role="admin")
    first_id = client.get("/api/auth/me", headers=admin).json()["id"]
    second_id = client.get("/api/auth/me", headers=second).json()["id"]
    # with two admins, one may remove the other...
    assert client.patch(f"/api/admin/staff/{second_id}", headers=admin, json={"role": "staff"}).status_code == 200
    # ...but the remaining one can't be demoted by anyone (only admins can call this anyway)
    assert client.patch(f"/api/admin/staff/{first_id}", headers=admin, json={"isActive": False}).status_code == 400


def test_deactivate_and_reset_password_end_sessions(client, admin):
    headers = make_staff(client, admin, "leaver@example.com", permissions=["bookings.manage"])
    uid = client.get("/api/auth/me", headers=headers).json()["id"]

    res = client.post(f"/api/admin/staff/{uid}/reset-password", headers=admin, json={"password": "Reset#Pass789"})
    assert res.status_code == 200
    assert client.get("/api/auth/me", headers=headers).status_code == 401  # old session is gone
    again = login(client, "leaver@example.com", "Reset#Pass789")
    assert client.get("/api/auth/me", headers=again).json()["mustChangePassword"] is True

    assert client.patch(f"/api/admin/staff/{uid}", headers=admin, json={"isActive": False}).status_code == 200
    assert client.get("/api/auth/me", headers=again).status_code == 401
    assert client.post("/api/auth/login", json={"identifier": "leaver@example.com", "password": "Reset#Pass789"}).status_code == 401

    actions = {log["action"] for log in client.get("/api/audit-logs", headers=admin).json()}
    assert {"CREATE_STAFF", "RESET_STAFF_PASSWORD", "UPDATE_STAFF"} <= actions


def test_customers_cannot_be_edited_through_staff_api(client, admin):
    customers = client.get("/api/admin/users", headers=admin, params={"role": "customer"}).json()
    assert client.patch(f"/api/admin/staff/{customers[0]['id']}", headers=admin, json={"role": "admin"}).status_code == 404


# ------------------------------------------------------------------ permissions
def test_staff_without_permissions_is_denied_everywhere(client, admin):
    """Deny by default: a staff account with no permissions may only use public and self-service endpoints."""
    headers = make_staff(client, admin, "nobody.staff@example.com")
    allowed = {
        ("GET", "/api/health"),
        ("GET", "/api/auth/me"), ("PATCH", "/api/auth/me"), ("POST", "/api/auth/change-password"),
        ("GET", "/api/notifications"), ("GET", "/api/notifications/unread-count"), ("POST", "/api/notifications/read-all"),
        ("GET", "/api/vehicles"), ("GET", "/api/service-history"),  # their own (empty) lists
        ("GET", "/api/services"), ("GET", "/api/addons"), ("GET", "/api/vehicle-brands"), ("GET", "/api/packages"),
        ("GET", "/api/offers"), ("GET", "/api/coupons"), ("GET", "/api/reviews"), ("GET", "/api/settings"), ("GET", "/api/bookings/availability"),
        ("GET", "/api/payments/config"),  # public: which payment options are on
    }
    leaks, checked = [], 0
    # The OpenAPI schema lists every endpoint (app.routes doesn't flatten included routers in this FastAPI version).
    for template, operations in app.openapi()["paths"].items():
        for method in operations:
            method = method.upper()
            if (method, template) in allowed:
                continue
            path = re.sub(r"\{[^}]+\}", "x", template)
            res = client.request(method, path, headers=headers, json={})
            checked += 1
            if 200 <= res.status_code < 300:
                leaks.append(f"{method} {template} -> {res.status_code}")
    assert checked > 60, checked
    assert leaks == [], leaks


def test_front_desk_permissions(client, admin):
    desk = make_staff(client, admin, "desk@example.com", permissions=["bookings.manage", "pickup.manage", "enquiries.manage", "invoices.view"])
    assert client.get("/api/bookings", headers=desk).status_code == 200
    assert len(client.get("/api/bookings", headers=desk).json()) == len(client.get("/api/bookings", headers=admin).json())
    assert client.get("/api/pickup-drop", headers=desk).status_code == 200
    assert client.get("/api/contact", headers=desk).status_code == 200
    assert client.get("/api/invoices", headers=desk).status_code == 200
    # no rights to these
    assert client.get("/api/audit-logs", headers=desk).status_code == 403
    assert client.post("/api/coupons", headers=desk, json={
        "code": "DESK5", "discountType": "flat", "value": 5}).status_code == 403
    assert client.post("/api/inventory/parts", headers=desk, json={}).status_code == 403
    invoices = client.get("/api/invoices", headers=desk).json()
    unpaid = [i for i in invoices if i["paymentStatus"] != "paid"]
    if unpaid:
        res = client.post(f"/api/invoices/{unpaid[0]['id']}/pay", headers=desk, json={"method": "Cash at Counter", "amount": 1})
        assert res.status_code == 403  # recording cash needs invoices.manage


def test_accountant_permissions(client, admin):
    acct = make_staff(client, admin, "accounts@example.com", permissions=["invoices.manage", "reports.view"])
    me = client.get("/api/auth/me", headers=acct).json()
    assert set(me["permissions"]) == {"invoices.manage", "invoices.view", "reports.view"}  # manage implies view
    assert client.get("/api/invoices", headers=acct).status_code == 200
    assert client.get("/api/service-history", headers=acct).status_code == 200
    assert client.get("/api/job-cards", headers=acct).status_code == 403
    assert client.get("/api/inventory/parts", headers=acct).status_code == 403


def test_permission_changes_apply_immediately(client, admin):
    headers = make_staff(client, admin, "changing@example.com", permissions=["reviews.manage"])
    uid = client.get("/api/auth/me", headers=headers).json()["id"]
    assert client.get("/api/audit-logs", headers=headers).status_code == 403
    assert client.patch(f"/api/admin/staff/{uid}", headers=admin, json={"permissions": ["audit.view"]}).status_code == 200
    assert client.get("/api/audit-logs", headers=headers).status_code == 200  # same token, new rights


def test_staff_can_work_a_job_with_jobcards_permission(client, admin):
    floor = make_staff(client, admin, "floor@example.com", permissions=["jobcards.manage"])
    cards = client.get("/api/job-cards", headers=floor).json()
    assert cards
    ref = cards[0]["id"]
    res = client.post(f"/api/job-cards/{ref}/diagnosis", headers=floor, json={"diagnosis": "Checked by floor manager"})
    assert res.status_code in (200, 201), res.text
    assert client.get("/api/inventory/parts", headers=floor).status_code == 200  # needed to add parts to jobs
    assert client.post("/api/inventory/parts", headers=floor, json={}).status_code == 403


def test_permission_presets_endpoint(client, admin):
    data = client.get("/api/admin/permissions", headers=admin).json()
    keys = {p["key"] for p in data["permissions"]}
    assert "bookings.manage" in keys and "audit.view" in keys and len(keys) == 14
    presets = {p["id"]: set(p["permissions"]) for p in data["presets"]}
    assert presets["accountant"] == {"invoices.manage", "reports.view"}
    assert "pricing.manage" not in presets["manager"] and "audit.view" not in presets["manager"]


def test_mutations_with_real_ids_need_the_right_permission(client, admin):
    reviewer = make_staff(client, admin, "reviewer@example.com", permissions=["reviews.manage"])
    booking = client.get("/api/bookings", headers=admin).json()[0]["id"]
    card = client.get("/api/job-cards", headers=admin).json()[0]["id"]
    part = client.get("/api/inventory/parts", headers=admin).json()[0]["id"]
    tech = client.get("/api/technicians", headers=admin).json()[0]["id"]
    calls = [
        ("POST", f"/api/bookings/{booking}/assign", {"bayNumber": "Bay 1"}),
        ("PATCH", f"/api/bookings/{booking}/status", {"status": "CANCELLED"}),
        ("POST", f"/api/bookings/{booking}/cancel", {"reason": "x"}),
        ("POST", f"/api/job-cards/{card}/diagnosis", {"diagnosis": "x"}),
        ("POST", f"/api/job-cards/{card}/cancel", {"reason": "x"}),
        ("POST", f"/api/inventory/parts/{part}/adjust", {"newQuantity": 1, "reason": "x"}),
        ("DELETE", f"/api/inventory/parts/{part}", None),
        ("PATCH", f"/api/technicians/{tech}", {"status": "off_duty"}),
        ("POST", f"/api/invoices/from-booking/{booking}", None),
    ]
    for method, path, body in calls:
        res = client.request(method, path, headers=reviewer, json=body)
        assert res.status_code == 403, (method, path, res.status_code, res.text)


def test_technician_never_sees_invoices(client, admin, tech):
    bookings = client.get("/api/bookings", headers=tech).json()
    assert bookings, "seeded technician should have assigned bookings"
    for b in bookings[:3]:
        assert client.get(f"/api/bookings/{b['id']}/invoice", headers=tech).status_code == 403
        assert client.get(f"/api/bookings/{b['id']}/tracking", headers=tech).json()["invoice"] is None


def test_password_reset_link_works_once(client, admin):
    make_staff(client, admin, "once@example.com", permissions=[])
    token = client.post("/api/auth/forgot-password", json={"identifier": "once@example.com"}).json()["resetToken"]
    assert client.post("/api/auth/reset-password", json={"token": token, "newPassword": "First#Reset1"}).status_code == 200
    assert client.post("/api/auth/reset-password", json={"token": token, "newPassword": "Second#Reset2"}).status_code == 400
    login(client, "once@example.com", "First#Reset1")


def test_technician_moved_to_office_goes_off_duty(client, admin):
    headers = make_staff(client, admin, "switch@example.com", role="technician", name="Switch Tech")
    uid = client.get("/api/auth/me", headers=headers).json()["id"]
    res = client.patch(f"/api/admin/staff/{uid}", headers=admin, json={"role": "staff", "permissions": ["bookings.manage"]})
    assert res.status_code == 200 and res.json()["permissions"] == ["bookings.manage"]
    tech = [t for t in client.get("/api/technicians", headers=admin).json() if t["name"] == "Switch Tech"][0]
    assert tech["status"] == "off_duty"
    assert client.get("/api/bookings", headers=headers).status_code == 200  # same session, new role


def test_seeded_demo_staff_match_the_presets(client):
    """Fresh seeds include one office account per preset so every portal view can be tried out."""
    from app.permissions import PRESETS

    presets = {p["id"]: set(p["permissions"]) for p in PRESETS}
    for email, preset in (("priya@torqx.com", "manager"), ("neha@torqx.com", "front_desk"), ("amit@torqx.com", "accountant")):
        me = client.get("/api/auth/me", headers=login(client, email)).json()
        assert me["role"] == "staff" and not me["mustChangePassword"], email
        assert set(me["grantedPermissions"]) == presets[preset], email
