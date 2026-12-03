"""Editable pricing: staff with pricing.manage change prices; quotes and the public catalogue follow."""
from .test_staff import make_staff


def _quote(client, **body) -> dict:
    res = client.post("/api/pricing/quote", json=body)
    assert res.status_code == 200, res.text
    return res.json()


def _service(client) -> dict:
    # A fixed-price service on an economy car: no trim multiplier, base price used as is.
    return next(s for s in client.get("/api/services").json() if not s.get("isInspectionDependent"))


def test_service_prices_change_quotes_and_catalogue(client, admin):
    pricer = make_staff(client, admin, "pricer@example.com", permissions=["pricing.manage"])
    s = _service(client)
    res = client.put(f"/api/catalog/services/{s['id']}/prices", headers=pricer,
                     json={"economy": 1234, "premium": 2345, "luxury": 3456})
    assert res.status_code == 200, res.text
    assert res.json()["basePriceEconomy"] == 1234 and res.json()["priceEstimate"].endswith("₹1,234")

    live = next(x for x in client.get("/api/services").json() if x["id"] == s["id"])
    assert (live["basePriceEconomy"], live["basePricePremium"], live["basePriceLuxury"]) == (1234, 2345, 3456)
    # Unknown brand prices as economy with multiplier 1; 1234 rounds to the nearest 50.
    assert _quote(client, serviceId=s["id"], brandName="NoSuchBrand")["serviceBasePrice"] == 1250

    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(l["action"] == "UPDATE_PRICES" and s["title"] in l["details"] for l in logs)


def test_addon_and_pickup_prices(client, admin):
    pricer = make_staff(client, admin, "pricer2@example.com", permissions=["pricing.manage"])
    s = _service(client)
    addon = client.get("/api/addons").json()[0]
    assert client.put(f"/api/catalog/addons/{addon['id']}/prices", headers=pricer,
                      json={"economy": 111, "premium": 222, "luxury": 333}).status_code == 200
    assert _quote(client, serviceId=s["id"], brandName="NoSuchBrand", addonIds=[addon["id"]])["addonsTotal"] == 111

    res = client.put("/api/catalog/pickup-drop-prices", headers=pricer, json={"pickupOnly": 350, "pickupAndDrop": 600})
    assert res.status_code == 200, res.text
    assert res.json() == {"garage_drop": 0, "pickup_only": 350, "pickup_and_drop": 600}
    assert client.get("/api/settings").json()["pickup_drop_prices"]["pickup_only"] == 350
    assert _quote(client, serviceId=s["id"], pickupDrop="pickup_and_drop")["pickupDropFee"] == 600


def test_validation(client, admin):
    s = _service(client)
    bad = [{"economy": -1, "premium": 1, "luxury": 1}, {"economy": 1, "premium": 1}, {"economy": 1, "premium": 1, "luxury": 10_000_001}]
    for body in bad:
        assert client.put(f"/api/catalog/services/{s['id']}/prices", headers=admin, json=body).status_code == 422
    assert client.put("/api/catalog/services/nope/prices", headers=admin, json={"economy": 1, "premium": 1, "luxury": 1}).status_code == 404
    assert client.put("/api/catalog/addons/nope/prices", headers=admin, json={"economy": 1, "premium": 1, "luxury": 1}).status_code == 404
    assert client.put("/api/catalog/pickup-drop-prices", headers=admin, json={"pickupOnly": -5, "pickupAndDrop": 1}).status_code == 422


def test_only_pricing_managers(client, admin, tech, customer):
    s = _service(client)
    body = {"economy": 1, "premium": 1, "luxury": 1}
    coupons_only = make_staff(client, admin, "coupons.only@example.com", permissions=["coupons.manage"])
    for headers in (tech, customer, coupons_only, {}):
        assert client.put(f"/api/catalog/services/{s['id']}/prices", headers=headers, json=body).status_code in (401, 403)
        assert client.put("/api/catalog/pickup-drop-prices", headers=headers, json={"pickupOnly": 1, "pickupAndDrop": 1}).status_code in (401, 403)
