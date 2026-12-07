"""Website content the owner edits (content.manage): offer banner, stats strip, team. Public via /api/settings."""
from .test_staff import make_staff

OFFER = {"enabled": True, "badge": "Diwali offer", "title": "Free car wash with every service", "text": "Till 15 November."}
STATS = {"items": [{"value": 12, "suffix": "+", "label": "Years", "sublabel": "In Pune"},
                   {"value": 8000, "suffix": "+", "label": "Cars serviced", "sublabel": ""}]}
TEAM = {"members": [{"name": "Ravi Patil", "role": "Head mechanic", "yearsExperience": 14, "note": "Maruti & Hyundai"},
                    {"name": "Sana Shaikh", "role": "Service advisor"}]}


def test_owner_edits_content_and_site_reads_it(client, admin):
    assert client.put("/api/site-content/offer", headers=admin, json=OFFER).status_code == 200
    assert client.put("/api/site-content/stats", headers=admin, json=STATS).status_code == 200
    assert client.put("/api/site-content/team", headers=admin, json=TEAM).status_code == 200

    public = client.get("/api/settings").json()
    assert public["site_offer"] == OFFER
    assert public["site_stats"]["items"][1]["value"] == 8000
    assert public["site_team"]["members"][0]["yearsExperience"] == 14
    assert public["site_team"]["members"][1]["name"] == "Sana Shaikh"

    off = {**OFFER, "enabled": False}
    assert client.put("/api/site-content/offer", headers=admin, json=off).json()["enabled"] is False
    logs = client.get("/api/audit-logs", headers=admin).json()
    assert any(l["action"] == "UPDATE_SITE_CONTENT" and "offer" in l["details"] for l in logs)


def test_validation(client, admin):
    assert client.put("/api/site-content/offer", headers=admin, json={**OFFER, "title": ""}).status_code == 422
    assert client.put("/api/site-content/stats", headers=admin, json={"items": []}).status_code == 422
    assert client.put("/api/site-content/stats", headers=admin, json={"items": [{**STATS["items"][0], "value": -1}]}).status_code == 422
    assert client.put("/api/site-content/team", headers=admin, json={"members": [{"name": "", "role": "x"}]}).status_code == 422
    # An empty team is fine: the section hides itself.
    assert client.put("/api/site-content/team", headers=admin, json={"members": []}).status_code == 200


def test_only_content_managers(client, admin, tech, customer):
    reviewer = make_staff(client, admin, "reviewer.content@example.com", permissions=["reviews.manage"])
    for headers in (tech, customer, reviewer, {}):
        assert client.put("/api/site-content/offer", headers=headers, json=OFFER).status_code in (401, 403)
        assert client.put("/api/site-content/team", headers=headers, json=TEAM).status_code in (401, 403)
    writer = make_staff(client, admin, "writer@example.com", permissions=["content.manage"])
    assert client.put("/api/site-content/stats", headers=writer, json=STATS).status_code == 200
