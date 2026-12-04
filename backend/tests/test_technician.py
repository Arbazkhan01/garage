"""Technician summary: real current bay, shift and performance (no fixed demo values)."""
from datetime import date, timedelta

from .conftest import login
from .test_staff import make_staff

FUTURE = (date.today() + timedelta(days=12)).isoformat()
QC_KEYS = ("engine", "brakes", "tyres", "lights", "ac", "fluidLevels", "electrical", "exterior", "interior", "roadTest")


def _tech_id(client, admin, name) -> str:
    return next(t["id"] for t in client.get("/api/technicians", headers=admin).json() if t["name"] == name)


def _checked_in_job(client, admin, tech_id, reg) -> dict:
    sid = client.get("/api/services").json()[0]["id"]
    res = client.post("/api/bookings", json={
        "customerName": "Perf Test", "customerPhone": "+91 98000 11111", "customerEmail": "perf@example.com",
        "vehicleBrand": "Honda", "vehicleModel": "City", "vehicleVariant": "Standard", "vehicleRegNumber": reg,
        "serviceId": sid, "serviceDate": FUTURE, "serviceTime": "02:00 PM - 04:00 PM"})
    assert res.status_code == 201, res.text
    res = client.post(f"/api/bookings/{res.json()['id']}/check-in", json={"technicianId": tech_id}, headers=admin)
    assert res.status_code == 200, res.text
    return res.json()["jobCard"]


def test_new_technician_starts_empty(client, admin):
    tara = make_staff(client, admin, "tara.tech@example.com", role="technician", name="Tara Tech")
    res = client.get("/api/technician/me/summary", headers=tara)
    assert res.status_code == 200, res.text
    s = res.json()
    assert s["technician"]["name"] == "Tara Tech"
    assert s["current"] == [] and s["recent"] == []
    assert s["shift"] == {"start": "09:00", "end": "18:30"}
    p = s["performance"]
    assert (p["thisWeek"], p["thisMonth"], p["allTime"]) == (0, 0, 0)
    assert p["qcPassRate"] is None and p["avgHours"] is None and p["reworks"] == 0


def test_summary_follows_real_work(client, admin):
    tara = login(client, "tara.tech@example.com", "MyOwnPass#456")
    tid = _tech_id(client, admin, "Tara Tech")
    jc = _checked_in_job(client, admin, tid, "MH 12 PF 0001")

    current = client.get("/api/technician/me/summary", headers=tara).json()["current"]
    assert [c["jobCardNumber"] for c in current] == [jc["jobCardNumber"]]
    assert current[0]["bay"] == jc["serviceBay"] and current[0]["bay"]

    for step in ("DIAGNOSIS", "WORK_IN_PROGRESS"):
        assert client.post(f"/api/job-cards/{jc['id']}/status", json={"status": step}, headers=tara).status_code == 200
    ok = {k: "PASS" for k in QC_KEYS}
    r = client.post(f"/api/job-cards/{jc['id']}/quality-check", json={"inspectorName": "QA", "items": {**ok, "ac": "FAIL"}}, headers=tara)
    assert r.json()["passed"] is False
    r = client.post(f"/api/job-cards/{jc['id']}/quality-check", json={"inspectorName": "QA", "items": ok}, headers=tara)
    assert r.json()["passed"] is True

    s = client.get("/api/technician/me/summary", headers=tara).json()
    assert s["current"] == []  # work done, bay released
    p = s["performance"]
    assert (p["thisWeek"], p["thisMonth"], p["allTime"]) == (1, 1, 1)
    assert p["qcChecks"] == 2 and p["qcPassRate"] == 50.0 and p["reworks"] == 1
    assert p["avgHours"] is not None and p["avgHours"] >= 0
    recent = s["recent"][0]
    assert recent["jobCardNumber"] == jc["jobCardNumber"] and recent["qc"] == "PASS" and recent["reworks"] == 1
    assert recent["finishedAt"].endswith("Z")

    # delivery doesn't count the same job twice
    total = next(i for i in client.get("/api/invoices", headers=admin).json() if i["bookingId"] == jc["bookingId"])["total"]
    assert client.post(f"/api/job-cards/{jc['id']}/deliver", headers=admin, json={
        "deliveryType": "workshop_pickup", "payment": {"method": "Cash at Counter", "amount": total}}).status_code == 200
    assert client.get("/api/technician/me/summary", headers=tara).json()["performance"]["allTime"] == 1


def test_owner_sees_every_technician(client, admin):
    rows = client.get("/api/technicians/performance", headers=admin).json()
    ids = {t["id"] for t in client.get("/api/technicians", headers=admin).json()}
    assert {r["technicianId"] for r in rows} == ids
    tid = _tech_id(client, admin, "Tara Tech")
    tara_row = next(r for r in rows if r["technicianId"] == tid)
    assert tara_row["allTime"] == 1 and tara_row["qcPassRate"] == 50.0
    full = client.get(f"/api/technicians/{tid}/summary", headers=admin)
    assert full.status_code == 200 and full.json()["technician"]["id"] == tid
    assert client.get("/api/technicians/nope/summary", headers=admin).status_code == 404


def test_shift_is_set_by_workshop_managers(client, admin):
    tid = _tech_id(client, admin, "Tara Tech")
    r = client.patch(f"/api/technicians/{tid}", json={"shiftStart": "08:30", "shiftEnd": "17:00"}, headers=admin)
    assert r.status_code == 200, r.text
    tara = login(client, "tara.tech@example.com", "MyOwnPass#456")
    assert client.get("/api/technician/me/summary", headers=tara).json()["shift"] == {"start": "08:30", "end": "17:00"}

    assert client.patch(f"/api/technicians/{tid}", json={"shiftStart": "25:00"}, headers=admin).status_code == 422
    assert client.patch(f"/api/technicians/{tid}", json={"shiftStart": "18:00", "shiftEnd": "09:00"}, headers=admin).status_code == 422

    desk = make_staff(client, admin, "desk.shift@example.com", permissions=["bookings.manage"])
    assert client.patch(f"/api/technicians/{tid}", json={"shiftEnd": "19:00"}, headers=desk).status_code == 403
    assert client.get(f"/api/technicians/{tid}/summary", headers=desk).status_code == 200  # can view the floor


def test_access_rules(client, admin, tech, customer):
    tid = _tech_id(client, admin, "Tara Tech")
    assert client.get("/api/technician/me/summary", headers=customer).status_code == 403
    assert client.get("/api/technician/me/summary", headers=admin).status_code == 403  # owner has no bay; uses /technicians/{id}
    # a technician sees only their own numbers
    assert client.get(f"/api/technicians/{tid}/summary", headers=tech).status_code == 403
    assert client.get("/api/technicians/performance", headers=tech).status_code == 403
    assert client.get("/api/technicians/performance", headers=customer).status_code == 403
    accountant = make_staff(client, admin, "acct.tech@example.com", permissions=["invoices.view"])
    assert client.get("/api/technicians/performance", headers=accountant).status_code == 403
