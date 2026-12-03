from datetime import date, timedelta

from .conftest import login

FUTURE = (date.today() + timedelta(days=10)).isoformat()
QC_KEYS = ("engine", "brakes", "tyres", "lights", "ac", "fluidLevels", "electrical", "exterior", "interior", "roadTest")


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_login_rules(client):
    assert client.post("/api/auth/login", json={"identifier": "admin@torqx.com", "password": "wrong"}).status_code == 401
    assert client.post("/api/auth/login", json={"identifier": "nobody@x.com", "password": "password123"}).status_code == 401
    # login by phone works too
    res = client.post("/api/auth/login", json={"identifier": "+91 98765 43210", "password": "password123"})
    assert res.status_code == 200 and res.json()["user"]["role"] == "admin"
    assert "passwordHash" not in res.json()["user"]


def test_auth_required_and_roles(client, customer, tech):
    assert client.get("/api/bookings").status_code == 401
    assert client.get("/api/audit-logs", headers=customer).status_code == 403
    assert client.get("/api/inventory/parts", headers=customer).status_code == 403
    assert client.get("/api/invoices", headers=tech).status_code == 403


def test_register_is_always_customer(client):
    res = client.post("/api/auth/register", json={
        "name": "New Person", "email": "new.person@example.com", "phone": "+91 90000 11111",
        "password": "secret123", "role": "admin",
    })
    assert res.status_code == 201
    assert res.json()["user"]["role"] == "customer"
    dup = client.post("/api/auth/register", json={
        "name": "New Person", "email": "NEW.person@example.com", "phone": "+91 90000 11111", "password": "secret123"})
    assert dup.status_code == 409


def test_catalog_and_pricing(client):
    services = client.get("/api/services").json()
    assert len(services) == 17
    sid = services[0]["id"]
    quote = client.post("/api/pricing/quote", json={
        "brandName": "BMW", "modelName": "3 Series", "variantName": "330i M Sport",
        "serviceId": sid, "pickupDrop": "pickup_and_drop", "couponCode": "TORQX10"}).json()
    assert quote["grandTotal"] == quote["subtotal"] - quote["discountAmount"] + quote["gstAmount"]
    assert quote["pickupDropFee"] == 499
    assert quote["couponCode"] == "TORQX10" and quote["discountAmount"] > 0
    bad = client.post("/api/coupons/validate", json={"code": "NOPE", "subtotal": 5000}).json()
    assert bad["valid"] is False
    assert client.get("/api/reviews").json()  # approved reviews are public


def test_full_service_lifecycle(client, admin, tech, customer):
    # --- guest books online (price is computed server-side)
    sid = client.get("/api/services").json()[0]["id"]
    body = {
        "customerName": "Walk In", "customerPhone": "+91 98000 00000", "customerEmail": "walkin@example.com",
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleVariant": "Standard", "vehicleRegNumber": "MH 12 ZZ 0001",
        "serviceId": sid, "serviceDate": FUTURE, "serviceTime": "10:00 AM - 12:00 PM",
    }
    res = client.post("/api/bookings", json=body)
    assert res.status_code == 201, res.text
    booking = res.json()
    bid = booking["id"]
    assert booking["status"] == "BOOKING_CONFIRMED" and booking["priceBreakdown"]["grandTotal"] > 0
    assert "userId" not in booking  # guest

    # public tracker hides contact details
    tracking = client.get(f"/api/bookings/{bid}/tracking").json()
    assert "customerPhone" not in tracking["booking"]

    # cannot jump straight to work-in-progress
    r = client.patch(f"/api/bookings/{bid}/status", json={"status": "WORK_IN_PROGRESS"}, headers=admin)
    assert r.status_code == 409

    # --- check-in creates job card + occupies bay + assigns technician
    r = client.post(f"/api/bookings/{bid}/check-in", json={"technicianId": "tech-1"}, headers=admin)
    assert r.status_code == 200, r.text
    jc = r.json()["jobCard"]
    jcid = jc["id"]
    assert jc["jobStatus"] == "VEHICLE_RECEIVED" and jc["jobCardNumber"].startswith("TORQX-JC-")
    assert client.post(f"/api/bookings/{bid}/check-in", json={}, headers=admin).status_code == 409  # not twice

    # technician (tech-1 = Rahul) sees it; an unrelated customer does not
    assert any(j["id"] == jcid for j in client.get("/api/job-cards", headers=tech).json())
    assert client.get(f"/api/job-cards/{jcid}", headers=customer).status_code == 403

    # --- inspection + quotation + approval (guest booking => admin approves on their behalf)
    cats = {k: {"title": k, "icon": "x", "items": []} for k in ("engine", "brakes", "tyres", "battery", "suspension", "ac")}
    assert client.put(f"/api/bookings/{bid}/inspection", json={"categories": {"engine": {}}}, headers=tech).status_code == 422
    r = client.put(f"/api/bookings/{bid}/inspection", json={"categories": cats, "overallHealthScore": 90}, headers=tech)
    assert r.status_code == 200, r.text

    r = client.put(f"/api/bookings/{bid}/quotation", json={"items": [{"name": "Pads", "type": "parts", "cost": 1000}]}, headers=tech)
    assert r.status_code == 200 and r.json()["total"] == 1180 and r.json()["status"] == "pending"
    r = client.post(f"/api/bookings/{bid}/quotation/respond", json={"status": "approved"}, headers=admin)
    assert r.status_code == 200
    assert client.get(f"/api/bookings/{bid}", headers=admin).json()["status"] == "WORK_IN_PROGRESS"

    # --- parts: stock is reserved, over-reservation is refused
    parts = client.get("/api/inventory/parts", headers=admin).json()
    part = next(p for p in parts if p["stockQuantity"] - p.get("reservedQuantity", 0) >= 2)
    before = client.get(f"/api/inventory/parts/{part['id']}", headers=admin).json()
    r = client.post(f"/api/job-cards/{jcid}/parts", json={"inventoryPartId": part["id"], "quantity": 2}, headers=tech)
    assert r.status_code == 201, r.text
    after = client.get(f"/api/inventory/parts/{part['id']}", headers=admin).json()
    assert after["reservedQuantity"] == before.get("reservedQuantity", 0) + 2
    too_many = client.post(f"/api/job-cards/{jcid}/parts", json={"inventoryPartId": part["id"], "quantity": 99999}, headers=tech)
    assert too_many.status_code == 409

    # --- extra work needs customer sign-off
    r = client.post(f"/api/job-cards/{jcid}/additional-work", json={"description": "Wiper", "partsCost": 100, "labourCost": 100}, headers=tech)
    assert r.json()["jobStatus"] == "APPROVAL_PENDING"
    work_id = r.json()["additionalWork"][0]["id"]
    r = client.post(f"/api/job-cards/{jcid}/additional-work/{work_id}/respond", json={"decision": "approved"}, headers=admin)
    assert r.json()["approvalStatus"] == "APPROVED" and r.json()["jobStatus"] == "WORK_IN_PROGRESS"

    # --- QC: a failure sends it back to WIP, a pass generates the invoice
    ok = {k: "PASS" for k in QC_KEYS}
    r = client.post(f"/api/job-cards/{jcid}/quality-check", json={"inspectorName": "QA", "items": {**ok, "brakes": "FAIL"}}, headers=tech)
    assert r.json()["passed"] is False and r.json()["jobCard"]["jobStatus"] == "WORK_IN_PROGRESS"
    r = client.post(f"/api/job-cards/{jcid}/quality-check", json={"inspectorName": "QA", "items": ok}, headers=tech)
    assert r.json()["passed"] is True and r.json()["invoice"]["paymentStatus"] == "pending"
    invoice = r.json()["invoice"]
    assert invoice["total"] == invoice["subtotal"] + invoice["gst"]
    assert client.post(f"/api/job-cards/{jcid}/deliver", json={}, headers=tech).status_code == 403  # admin only

    # --- partial payment, then delivery completes the job and deducts stock
    r = client.post(f"/api/invoices/{invoice['id']}/pay", json={"method": "UPI", "amount": 500}, headers=admin)
    assert r.status_code == 200 and r.json()["invoice"]["paymentStatus"] == "partially_paid"
    r = client.post(f"/api/job-cards/{jcid}/deliver", json={"deliveryType": "workshop_pickup"}, headers=admin)
    assert r.status_code == 200, r.text
    assert r.json()["jobCard"]["jobStatus"] == "COMPLETED"
    final_part = client.get(f"/api/inventory/parts/{part['id']}", headers=admin).json()
    assert final_part["stockQuantity"] == before["stockQuantity"] - 2
    assert final_part["reservedQuantity"] == before.get("reservedQuantity", 0)
    inv = client.get(f"/api/invoices/{invoice['id']}", headers=admin).json()
    assert inv["paymentStatus"] == "paid" and inv["remainingAmount"] == 0
    assert client.post(f"/api/invoices/{invoice['id']}/pay", json={"method": "UPI"}, headers=admin).status_code == 409
    assert client.get(f"/api/bookings/{bid}", headers=admin).json()["status"] == "COMPLETED"
    bays = client.get("/api/bays", headers=admin).json()
    assert all(b.get("currentBookingId") != bid for b in bays)
    assert client.get("/api/audit-logs", headers=admin).json()


def test_customer_scoping_and_vehicles(client, customer):
    mine = client.get("/api/bookings", headers=customer).json()
    assert mine and all(b.get("userId") == "user-vikram" or b["customerEmail"].startswith("vikram") for b in mine)
    other = login(client, "new.person@example.com", "secret123")
    assert client.get("/api/bookings", headers=other).json() == []
    assert client.get("/api/vehicles", headers=other).json() == []

    v = {"regNumber": "MH 14 QQ 1111", "brand": "Tata", "model": "Nexon", "year": 2023, "fuelType": "Petrol", "currentKm": 1200}
    created = client.post("/api/vehicles", json=v, headers=other)
    assert created.status_code == 201
    assert client.post("/api/vehicles", json=v, headers=other).status_code == 409
    # a different customer cannot touch it
    assert client.delete(f"/api/vehicles/{created.json()['id']}", headers=customer).status_code == 404


def test_capacity_blocks_overbooking(client):
    sid = client.get("/api/services").json()[0]["id"]
    slot = "04:00 PM - 06:00 PM"
    base = {"customerName": "Load Test", "customerPhone": "+91 98111 11111", "vehicleBrand": "Honda", "vehicleModel": "City",
            "serviceId": sid, "serviceDate": FUTURE, "serviceTime": slot}
    # 7 different cars (identical repeats would be treated as one double-submitted booking)
    codes = [client.post("/api/bookings", json={**base, "vehicleRegNumber": f"MH 12 LT {i:04d}"}).status_code for i in range(7)]
    assert codes[:6] == [201] * 6 and codes[6] == 409  # 6 bays
    avail = client.get("/api/bookings/availability", params={"date": FUTURE, "slots": slot}).json()
    assert avail[slot]["isFull"] is True
    past = client.post("/api/bookings", json={**base, "serviceDate": "2020-01-01"})
    assert past.status_code == 422


def test_password_reset(client):
    res = client.post("/api/auth/forgot-password", json={"identifier": "new.person@example.com"}).json()
    token = res["resetToken"]
    assert client.post("/api/auth/reset-password", json={"token": token, "newPassword": "brandnew1"}).status_code == 200
    login(client, "new.person@example.com", "brandnew1")
    # an access token must not work as a reset token
    access = client.post("/api/auth/login", json={"identifier": "new.person@example.com", "password": "brandnew1"}).json()["accessToken"]
    assert client.post("/api/auth/reset-password", json={"token": access, "newPassword": "hacked123"}).status_code == 400


def test_tracker_hides_personal_details_from_non_owners(client, admin, customer):
    bid = "TORQX-2026-00482"  # seeded booking owned by vikram@torqx.com, with a quotation

    def track(headers=None):
        res = client.get(f"/api/bookings/{bid}/tracking", headers=headers or {})
        assert res.status_code == 200, res.text
        return res.json()

    # guest: progress only
    guest = track()
    assert guest["restricted"] is True
    b = guest["booking"]
    for private in ("customerName", "customerPhone", "customerEmail", "priceBreakdown", "additionalNotes", "jobCardNumber", "driverName"):
        assert private not in b, private
    assert b["status"] and b["vehicleBrand"] and b["serviceName"]
    assert b["vehicleRegNumber"].startswith("••••") and b["vehicleRegNumber"].endswith("1234")
    assert guest["inspection"] is None and guest["quotation"] is None and guest["invoice"] is None
    assert guest["allowedTransitions"] == []

    # a different signed-in customer is treated like a guest
    client.post("/api/auth/register", json={"name": "Other Person", "email": "other@example.com", "phone": "+91 98111 22233", "password": "password123"})
    other = track(login(client, "other@example.com"))
    assert other["restricted"] is True and "customerName" not in other["booking"]

    # the owner and admin see everything
    for headers in (customer, admin):
        full = track(headers)
        assert full["restricted"] is False
        assert full["booking"]["customerName"] and full["booking"]["vehicleRegNumber"] == "MH 12 AB 1234"
        assert full["quotation"] is not None
        assert "customerPhone" not in full["booking"]


def test_double_submit_does_not_duplicate_booking(client, admin):
    sid = client.get("/api/services").json()[0]["id"]
    body = {
        "customerName": "Double Click", "customerPhone": "+91 98000 12345", "customerEmail": "double@example.com",
        "vehicleBrand": "BMW", "vehicleModel": "3 Series", "vehicleVariant": "330i M Sport",
        "serviceId": sid, "serviceDate": FUTURE, "serviceTime": "09:00 AM - 11:00 AM",
    }
    before = len(client.get("/api/bookings", headers=admin).json())
    ids = {client.post("/api/bookings", json=body).json()["id"] for _ in range(3)}
    assert len(ids) == 1  # three rapid identical submits -> one booking
    assert len(client.get("/api/bookings", headers=admin).json()) == before + 1

    # a genuinely different booking (another slot) is still created
    other = client.post("/api/bookings", json={**body, "serviceTime": "02:30 PM - 04:30 PM"}).json()
    assert other["id"] not in ids


def test_invoice_cannot_be_paid_twice(client, admin, customer):
    sid = client.get("/api/services").json()[0]["id"]
    booking = client.post("/api/bookings", json={
        "customerName": "Vikram Malhotra", "customerPhone": "+91 98221 44556", "customerEmail": "vikram@torqx.com",
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleRegNumber": "MH 12 PY 0001",
        "serviceId": sid, "serviceDate": FUTURE, "serviceTime": "11:30 AM - 01:30 PM",
    }).json()
    inv = client.post(f"/api/invoices/from-booking/{booking['id']}", headers=admin).json()
    # one invoice per booking: asking again returns the same invoice
    assert client.post(f"/api/invoices/from-booking/{booking['id']}", headers=admin).json()["id"] == inv["id"]
    total = inv["total"]

    # customers can't mark their own invoice paid (they claim a UPI payment or use Razorpay; see test_payments.py)
    assert client.post(f"/api/invoices/{inv['id']}/pay", json={"method": "UPI"}, headers=customer).status_code == 403

    # staff record a partial counter payment, then the same request again (retry / double click) -> charged once
    pay = {"method": "UPI", "amount": 1000, "transactionId": "TXN-TEST-1"}
    first = client.post(f"/api/invoices/{inv['id']}/pay", json=pay, headers=admin).json()["invoice"]
    again = client.post(f"/api/invoices/{inv['id']}/pay", json=pay, headers=admin).json()["invoice"]
    assert first["paidAmount"] == again["paidAmount"] == 1000
    assert again["paymentStatus"] == "partially_paid" and again["remainingAmount"] == total - 1000

    # paying more than what is left only takes what is left
    done = client.post(f"/api/invoices/{inv['id']}/pay", json={"method": "UPI", "amount": total * 5}, headers=admin).json()["invoice"]
    assert done["paidAmount"] == total and done["remainingAmount"] == 0 and done["paymentStatus"] == "paid"

    # a paid invoice can't be paid again
    assert client.post(f"/api/invoices/{inv['id']}/pay", json={"method": "UPI"}, headers=admin).status_code == 409
    payments = client.get(f"/api/invoices/{inv['id']}/payments", headers=customer).json()
    assert len(payments) == 2 and sum(p["amount"] for p in payments) == total
