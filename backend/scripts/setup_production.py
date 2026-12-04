"""Prepare a LIVE database: migrations, the service catalogue and settings, workshop bays, and the owner's login.

    python -m scripts.setup_production --owner-email you@example.com --owner-name "Your Name" --owner-phone "+91 ..."

The password is asked for on the terminal (or read from OWNER_PASSWORD). Unlike scripts.seed this adds NO demo
accounts, bookings, bills, reviews, coupons, technicians or stock. Safe to run again: tables that already have rows
are left alone, and an existing owner email is not changed. Add staff, technicians and drivers afterwards in
Admin > Staff & access.
"""
import argparse
import getpass
import json
import os
import sys
from pathlib import Path

from sqlalchemy import func, inspect, select

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app import models as m  # noqa: E402
from app.services.common import new_id  # noqa: E402
from app.security import hash_password  # noqa: E402
from scripts.seed import SEED_FILE, build  # noqa: E402

MIN_PASSWORD = 10


def _empty(db, model) -> bool:
    return (db.scalar(select(func.count()).select_from(model)) or 0) == 0


def setup(db, *, owner_name: str, owner_email: str, owner_phone: str, owner_password: str, data: dict | None = None) -> dict:
    """Load what a live garage needs (only into empty tables) and create the owner. Returns what was done."""
    if len(owner_password) < MIN_PASSWORD:
        raise ValueError(f"Use a password of at least {MIN_PASSWORD} characters.")
    email = owner_email.strip().lower()
    if not email or "@" not in email:
        raise ValueError("Give the owner's email address.")
    data = data or json.loads(SEED_FILE.read_text(encoding="utf-8"))
    done: dict = {}

    def load(name: str, model, rows: list[dict]):
        if _empty(db, model):
            db.add_all([build(model, r) for r in rows])
            done[name] = len(rows)
        else:
            done[name] = "kept"

    load("services", m.CatalogService, data["services"])
    load("addons", m.Addon, data["addons"])
    load("vehicle_brands", m.VehicleBrand, data["vehicleBrands"])
    load("packages", m.ServicePackage, data["servicePackages"])
    load("service_bays", m.ServiceBay, data["serviceBays"])

    brand = data["brandInfo"]
    settings = {
        "pickup_drop_prices": data["pickupDropPrices"],
        "brand_info": brand,
        "garage": {
            "garageName": brand.get("name", ""), "phone": brand.get("phoneDisplay", ""), "email": brand.get("email", ""),
            "address": brand.get("address", ""), "gstRate": 18,
            "defaultPickupFee": data["pickupDropPrices"].get("pickup_only", 299),
            "defaultPickupDropFee": data["pickupDropPrices"].get("pickup_and_drop", 499), "autoAssignBays": True,
        },
    }
    for key, value in settings.items():
        if db.get(m.Setting, key) is None:
            db.add(m.Setting(key=key, value=value))
            done[f"setting:{key}"] = "added"

    if db.scalar(select(m.User.id).where(func.lower(m.User.email) == email)) is not None:
        done["owner"] = "exists"
    else:
        db.add(m.User(id=new_id("user"), name=owner_name.strip() or "Owner", email=email, phone=owner_phone.strip(),
                      role="admin", member_since="", password_hash=hash_password(owner_password)))
        done["owner"] = "created"
    db.commit()
    return done


def main() -> None:
    from app.database import SessionLocal, engine
    from app.migrations import current_revision, upgrade_to_head

    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--owner-email", required=True)
    parser.add_argument("--owner-name", required=True)
    parser.add_argument("--owner-phone", default="")
    args = parser.parse_args()

    if inspect(engine).has_table("users") and current_revision(engine) is None:
        sys.exit("Tables exist but have no migration history. Run `alembic stamp 0001_baseline` once, then re-run this.")
    upgrade_to_head()

    password = os.environ.get("OWNER_PASSWORD") or ""
    if not password:
        password = getpass.getpass(f"Password for {args.owner_email} (min {MIN_PASSWORD} characters): ")
        if password != getpass.getpass("Same password again: "):
            sys.exit("The passwords don't match.")
    with SessionLocal() as db:
        demo = db.scalar(select(func.count()).select_from(m.User).where(m.User.email.like("%@torqx.com"))) or 0
        try:
            done = setup(db, owner_name=args.owner_name, owner_email=args.owner_email, owner_phone=args.owner_phone,
                         owner_password=password)
        except ValueError as err:
            sys.exit(str(err))
    for name, value in done.items():
        print(f"  {name:<28}{value}")
    if demo:
        print(f"\nWARNING: this database has {demo} demo account(s) (@torqx.com, password 'password123'). "
              "Deactivate or delete them in Admin > Staff & access before going live.")
    print("\nDone. Log in with the owner email, then add staff, technicians and drivers in Admin > Staff & access.")


if __name__ == "__main__":
    main()
