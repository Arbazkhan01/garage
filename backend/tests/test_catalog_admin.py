"""Catalogue management (catalog.manage): add, edit and hide car brands/models/variants, services and add-ons."""
from .test_staff import make_staff

ROTOR = {
    "name": "Rotor Motors", "country": "India", "category": "premium",
    "models": [{"name": "Volt", "category": "premium", "variants": [
        {"name": "Base", "fuelTypes": ["Electric"], "multiplier": 1.0},
        {"name": "Long Range", "fuelTypes": ["Electric"], "multiplier": 1.2},
    ]}],
}


def _brand(client, name):
    return next((b for b in client.get("/api/vehicle-brands").json() if b["name"] == name), None)


def _premium_long_range(service):
    return int(service["basePricePremium"] * 1.2 / 50 + 0.5) * 50


def _quote(client, **body):
    res = client.post("/api/pricing/quote", json=body)
    assert res.status_code == 200, res.text
    return res.json()


def test_add_brand_model_variant_and_price_with_it(client, admin):
    res = client.post("/api/catalog/brands", headers=admin, json=ROTOR)
    assert res.status_code == 201, res.text
    brand = _brand(client, "Rotor Motors")
    assert brand["active"] is True and brand["models"][0]["variants"][1]["multiplier"] == 1.2

    service = next(s for s in client.get("/api/services").json() if not s.get("isInspectionDependent"))
    q = _quote(client, serviceId=service["id"], brandName="Rotor Motors", modelName="Volt", variantName="Long Range")
    assert q["serviceBasePrice"] == _premium_long_range(service)

    assert client.post("/api/catalog/brands", headers=admin, json=ROTOR).status_code == 409  # same name again
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(l["action"] == "CATALOG_ADD_BRAND" and "Rotor Motors" in l["details"] for l in logs)


def test_edit_brand_hides_but_never_deletes(client, admin):
    body = {**ROTOR, "name": "Hide Motors"}
    assert client.post("/api/catalog/brands", headers=admin, json=body).status_code == 201

    # Add a model, hide a variant, hide the brand.
    edited = {k: v for k, v in body.items() if k != "name"}
    edited["models"] = [
        {"name": "Volt", "category": "premium", "variants": [
            {"name": "Base", "fuelTypes": ["Electric"], "multiplier": 1.0},
            {"name": "Long Range", "fuelTypes": ["Electric"], "multiplier": 1.2, "hidden": True},
        ]},
        {"name": "Spark", "category": "economy", "variants": [{"name": "LX", "fuelTypes": ["Petrol", "CNG"], "multiplier": 1.0}]},
    ]
    edited["active"] = False
    res = client.put("/api/catalog/brands/Hide Motors", headers=admin, json=edited)
    assert res.status_code == 200, res.text
    brand = _brand(client, "Hide Motors")
    assert brand["active"] is False and brand["models"][0]["variants"][1]["hidden"] is True
    assert [m["name"] for m in brand["models"]] == ["Volt", "Spark"]

    # Removing a model or a variant is refused: hide it instead.
    no_spark = {**edited, "models": edited["models"][:1]}
    res = client.put("/api/catalog/brands/Hide Motors", headers=admin, json=no_spark)
    assert res.status_code == 400 and "Spark" in res.json()["detail"]
    no_variant = {**edited, "models": [{**edited["models"][0], "variants": edited["models"][0]["variants"][:1]}, edited["models"][1]]}
    res = client.put("/api/catalog/brands/Hide Motors", headers=admin, json=no_variant)
    assert res.status_code == 400 and "Long Range" in res.json()["detail"]

    # A hidden variant still prices (an old customer's car keeps working).
    service = next(s for s in client.get("/api/services").json() if not s.get("isInspectionDependent"))
    q = _quote(client, serviceId=service["id"], brandName="Hide Motors", modelName="Volt", variantName="Long Range")
    assert q["serviceBasePrice"] == _premium_long_range(service)

    assert client.put("/api/catalog/brands/Nope", headers=admin, json=edited).status_code == 404


def test_brand_validation(client, admin):
    bad = [
        {**ROTOR, "name": "Bad1", "category": "sports"},
        {**ROTOR, "name": "Bad2", "models": [{"name": "X", "category": "economy", "variants": []}]},
        {**ROTOR, "name": "Bad3", "models": [{"name": "X", "category": "economy", "variants": [
            {"name": "A", "fuelTypes": ["Petrol"], "multiplier": 12}]}]},
        {**ROTOR, "name": "Bad4", "models": [ROTOR["models"][0], {**ROTOR["models"][0], "name": "volt"}]},  # duplicate model
        {**ROTOR, "name": " "},
    ]
    for body in bad:
        assert client.post("/api/catalog/brands", headers=admin, json=body).status_code == 422, body["name"]


def test_services_add_edit_hide(client, admin, customer):
    res = client.post("/api/catalog/services", headers=admin, json={
        "title": "Ozone Cabin Sanitising", "category": "detailing", "shortDesc": "9H ceramic layer",
        "duration": "1 day", "features": ["Paint correction", "2 coats"],
        "basePriceEconomy": 14999, "basePricePremium": 19999, "basePriceLuxury": 29999,
    })
    assert res.status_code == 201, res.text
    sid = res.json()["id"]
    assert sid == "ozone-cabin-sanitising" and res.json()["priceEstimate"] == "From ₹14,999"
    assert any(s["id"] == sid for s in client.get("/api/services").json())

    # Same title again gets its own id.
    again = client.post("/api/catalog/services", headers=admin, json={"title": "Ozone Cabin Sanitising", "category": "detailing"})
    assert again.status_code == 201 and again.json()["id"] != sid

    res = client.put(f"/api/catalog/services/{sid}", headers=admin, json={"title": "Ozone Cabin Sanitising Pro", "active": False})
    assert res.status_code == 200, res.text
    assert res.json()["basePriceEconomy"] == 14999  # untouched
    assert all(s["id"] != sid for s in client.get("/api/services").json())  # hidden from customers
    managed = client.get("/api/catalog/manage/services", headers=admin).json()
    assert next(s for s in managed if s["id"] == sid)["active"] is False

    # Hidden services can't be booked any more.
    res = client.post("/api/bookings", headers=customer, json={
        "customerName": "Vikram", "customerPhone": "+91 90000 11111",
        "vehicleBrand": "Maruti Suzuki", "vehicleModel": "Swift", "serviceId": sid,
        "serviceDate": "2030-01-10", "serviceTime": "10:00 AM",
    })
    assert res.status_code == 400 and "not offered" in res.json()["detail"]

    assert client.put("/api/catalog/services/nope", headers=admin, json={"active": False}).status_code == 404


def test_addons_add_edit_hide(client, admin):
    res = client.post("/api/catalog/addons", headers=admin, json={
        "title": "Rat Guard", "category": "safety", "priceEconomy": 499, "pricePremium": 699, "priceLuxury": 999,
    })
    assert res.status_code == 201, res.text
    aid = res.json()["id"]
    assert any(a["id"] == aid for a in client.get("/api/addons").json())

    assert client.put(f"/api/catalog/addons/{aid}", headers=admin, json={"active": False}).status_code == 200
    assert all(a["id"] != aid for a in client.get("/api/addons").json())
    assert next(a for a in client.get("/api/catalog/manage/addons", headers=admin).json() if a["id"] == aid)["active"] is False

    assert client.post("/api/catalog/addons", headers=admin, json={"title": "X", "category": "rockets"}).status_code == 422


def test_only_catalog_managers(client, admin, tech, customer):
    pricer = make_staff(client, admin, "pricer.cat@example.com", permissions=["pricing.manage"])
    for headers in (tech, customer, pricer, {}):
        assert client.post("/api/catalog/brands", headers=headers, json={**ROTOR, "name": "Sneaky"}).status_code in (401, 403)
        assert client.post("/api/catalog/services", headers=headers, json={"title": "Sneaky", "category": "mechanical"}).status_code in (401, 403)
        assert client.get("/api/catalog/manage/services", headers=headers).status_code in (401, 403)
    cataloguer = make_staff(client, admin, "cat@example.com", permissions=["catalog.manage"])
    assert client.post("/api/catalog/addons", headers=cataloguer, json={"title": "Mud Flaps", "category": "convenience"}).status_code == 201


def test_every_seeded_brand_saves_unchanged(client, admin):
    """The editor sends the whole brand back; the seed data must pass the same checks."""
    for brand in client.get("/api/vehicle-brands").json():
        body = {k: v for k, v in brand.items() if k != "name"}
        res = client.put(f"/api/catalog/brands/{brand['name']}", headers=admin, json=body)
        assert res.status_code == 200, (brand["name"], res.text)
        assert res.json()["models"] == [{**m, "hidden": m.get("hidden", False),
                                         "variants": [{**v, "hidden": v.get("hidden", False)} for v in m["variants"]]}
                                        for m in brand["models"]]
