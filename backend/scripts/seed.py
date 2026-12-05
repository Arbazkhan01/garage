"""Create tables and load the demo data exported from the frontend.

    python -m scripts.seed            # apply migrations (alembic upgrade head), seed only if empty
    python -m scripts.seed --reset    # DROP every table first, then re-seed (destroys data!)

Regenerate seed_data/seed.json after editing frontend/src/data/*:
    cd frontend && npx tsx ../backend/scripts/export_seed_data.mts
"""
import argparse
import json
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

from sqlalchemy import DateTime, inspect, select, text

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import models as m  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.migrations import current_revision, upgrade_to_head  # noqa: E402
from app.permissions import PRESETS  # noqa: E402
from app.services.state_machine import work_not_started  # noqa: E402
from app.security import hash_password  # noqa: E402
from app.utils import parse_dt, to_camel  # noqa: E402

SEED_FILE = Path(__file__).resolve().parents[1] / "seed_data" / "seed.json"
DEMO_PASSWORD = "password123"

# Accounts the frontend's demo login screen advertises (frontend/src/services/authService.ts).
# Same id as a seeded customer => the seeded profile is kept but its login email is overridden.
DEMO_LOGINS = {
    "user-vikram": {"email": "vikram@torqx.com"},
    "user-admin": {
        "id": "user-admin", "name": "Rajesh Nair", "email": "admin@torqx.com", "phone": "+91 98765 43210",
        "role": "admin", "address": "TORQX Autocare Operations Center, Baner, Pune",
        "avatar": "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80",
        "memberSince": "Founding Member (2020)",
    },
    "user-tech1": {
        "id": "user-tech1", "name": "Rahul Sharma", "email": "rahul@torqx.com", "phone": "+91 98220 11450",
        "role": "technician", "address": "Diagnostic Bay 01, TORQX Autocare, Pune",
        "avatar": "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80",
        "memberSince": "January 2022",
    },
    "user-driver1": {
        "id": "user-driver1", "name": "Ramesh Sawant", "email": "ramesh@torqx.com", "phone": "+91 98877 66554",
        "role": "driver", "address": "Pickup & Drop desk, TORQX Autocare, Pune", "memberSince": "March 2023",
    },
    # One office (staff) account per permission preset, so each limited admin view can be tried.
    **{
        f"user-staff-{preset}": {
            "id": f"user-staff-{preset}", "name": name, "email": email, "phone": phone, "role": "staff",
            "permissions": next(p["permissions"] for p in PRESETS if p["id"] == preset),
            "address": "Front office, TORQX Autocare, Pune", "memberSince": "2024",
        }
        for preset, name, email, phone in (
            ("manager", "Priya Kulkarni", "priya@torqx.com", "+91 98220 33001"),
            ("front_desk", "Neha Joshi", "neha@torqx.com", "+91 98220 33002"),
            ("accountant", "Amit Deshpande", "amit@torqx.com", "+91 98220 33003"),
        )
    },
}
TECHNICIAN_USER_LINKS = {"tech-1": "user-tech1"}
# Seeded pickup requests whose driver (by name) has a demo login.
DRIVER_USER_LINKS = {"Ramesh Sawant": "user-driver1"}


def build(model: type, row: dict[str, Any], **overrides: Any):
    """camelCase JSON row -> ORM instance (unknown keys ignored, DateTime columns parsed)."""
    cols = {c.key: c for c in inspect(model).mapper.column_attrs}
    kwargs: dict[str, Any] = {}
    for key, col in cols.items():
        camel = to_camel(key)
        if camel in row and row[camel] is not None:
            value = row[camel]
            if isinstance(model.__table__.columns[key].type, DateTime):
                value = parse_dt(value) or m.utcnow()
            kwargs[key] = value
    kwargs.update(overrides)
    return model(**kwargs)


def seed(db) -> dict[str, int]:
    data = json.loads(SEED_FILE.read_text(encoding="utf-8"))
    pw = hash_password(DEMO_PASSWORD)
    counts: dict[str, int] = {}

    def add_all(name: str, rows: list):
        db.add_all(rows)
        counts[name] = len(rows)

    # users -----------------------------------------------------------
    users: dict[str, dict] = {u["id"]: dict(u) for u in data["users"]}
    for uid, spec in DEMO_LOGINS.items():
        users[uid] = {**users.get(uid, {}), **spec}
    add_all("users", [build(m.User, u, password_hash=pw) for u in users.values()])
    db.flush()
    user_ids = set(users)

    add_all("vehicles", [build(m.Vehicle, v) for v in data["vehicles"] if v["userId"] in user_ids])

    # catalogue -------------------------------------------------------
    add_all("services", [build(m.CatalogService, s) for s in data["services"]])
    add_all("addons", [build(m.Addon, a) for a in data["addons"]])
    add_all("vehicle_brands", [build(m.VehicleBrand, b) for b in data["vehicleBrands"]])
    add_all("packages", [build(m.ServicePackage, p) for p in data["servicePackages"]])
    add_all("coupons", [build(m.Coupon, c) for c in data["coupons"]])
    add_all("offers", [build(m.ActiveOffer, o) for o in data["activeOffers"]])
    add_all("reviews", [
        build(m.Review, {**t, "approved": True, "date": "2026-08-20"}, id=f"rev-{i + 1}")
        for i, t in enumerate(data["testimonials"])
    ])
    brand = data["brandInfo"]
    db.add_all([
        m.Setting(key="pickup_drop_prices", value=data["pickupDropPrices"]),
        m.Setting(key="brand_info", value=brand),
        m.Setting(key="garage", value={
            "garageName": brand.get("name", "TORQX AUTOCARE"),
            "phone": brand.get("phoneDisplay", ""),
            "email": brand.get("email", ""),
            "address": brand.get("address", ""),
            "gstRate": 18,
            "defaultPickupFee": data["pickupDropPrices"].get("pickup_only", 299),
            "defaultPickupDropFee": data["pickupDropPrices"].get("pickup_and_drop", 499),
            "autoAssignBays": True,
        }),
    ])
    counts["settings"] = 3

    # workshop --------------------------------------------------------
    add_all("technicians", [
        build(m.Technician, t, user_id=TECHNICIAN_USER_LINKS.get(t["id"])) for t in data["technicians"]
    ])
    add_all("service_bays", [build(m.ServiceBay, b) for b in data["serviceBays"]])
    add_all("inventory_parts", [build(m.InventoryPart, p) for p in data["inventoryParts"]])
    db.flush()

    # bookings & workflow ----------------------------------------------
    bookings = data["bookings"]
    add_all("bookings", [
        build(m.Booking, b, user_id=b.get("userId") if b.get("userId") in user_ids else None,
              work_started_at=None if work_not_started(b.get("status")) else m.utcnow())
        for b in bookings
    ])
    db.flush()
    booking_ids = {b["id"] for b in bookings}

    add_all("inspections", [
        build(m.Inspection, {**r, "bookingId": bid}) for bid, r in data["inspections"].items() if bid in booking_ids
    ])
    add_all("quotations", [
        build(m.Quotation, {**r, "bookingId": bid}) for bid, r in data["quotations"].items() if bid in booking_ids
    ])
    add_all("job_cards", [build(m.JobCard, j) for j in data["jobCards"]])

    invoices = []
    for inv in data["invoices"]:
        paid = inv.get("paidAmount") or 0
        invoices.append(build(m.Invoice, inv, paid_amount=paid, remaining_amount=inv.get("remainingAmount", max(0, inv["total"] - paid))))
    add_all("invoices", invoices)

    add_all("pickup_drop_requests", [
        build(m.PickupDropRequest, p, driver_user_id=DRIVER_USER_LINKS.get(p.get("driverName"))) for p in data["pickupDropRequests"]
    ])
    add_all("notifications", [build(m.Notification, n) for n in data["notifications"]])
    add_all("audit_logs", [build(m.AuditLog, a) for a in data["auditLogs"]])
    add_all("service_history", [build(m.ServiceHistory, h) for h in data["serviceHistory"]])

    db.commit()
    return counts


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--reset", action="store_true", help="drop all tables first (DESTROYS ALL DATA)")
    args = parser.parse_args()

    if not SEED_FILE.exists():
        sys.exit(f"{SEED_FILE} not found. Generate it first (see this file's docstring).")

    if args.reset:
        print("Dropping all tables...")
        Base.metadata.drop_all(bind=engine)
        with engine.begin() as conn:
            conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
    elif inspect(engine).has_table("users") and current_revision(engine) is None:
        sys.exit("Tables exist but have no migration history. Run `alembic stamp 0001_baseline` once, then re-run this.")
    upgrade_to_head()  # creates the tables, or applies any pending migrations

    with SessionLocal() as db:
        if db.scalar(select(m.User.id).limit(1)) is not None:
            print("Database already has data - skipping seed. Use --reset to rebuild it.")
            return
        counts = seed(db)

    for name, n in counts.items():
        print(f"  {name:<22}{n}")
    print(f"\nDone. Demo logins (password '{DEMO_PASSWORD}'): vikram@torqx.com, admin@torqx.com, rahul@torqx.com, ramesh@torqx.com (driver), "
          "priya@ (manager), neha@ (front desk), amit@ (accountant)")


if __name__ == "__main__":
    main()
