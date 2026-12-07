"""Roles and granular staff permissions: the single list both the API and the admin UI use.

- admin       the owner: every permission, plus the owner-only actions (staff accounts, site settings).
- staff       office people: only the keys in users.permissions.
- technician  fixed access to the job cards assigned to them (see access.py), no permission keys.
- driver      only the pickups/drops assigned to them (routers/driver.py), no permission keys.
- customer    their own bookings, cars and invoices.
"""
from typing import Iterable

from .models import User
from .utils import serialize

CUSTOMER, ADMIN, STAFF, TECHNICIAN, DRIVER = "customer", "admin", "staff", "technician", "driver"
ROLES = (CUSTOMER, ADMIN, STAFF, TECHNICIAN, DRIVER)
STAFF_ROLES = (ADMIN, STAFF, TECHNICIAN, DRIVER)  # accounts managed under /api/admin/staff

PERMISSIONS: dict[str, tuple[str, str]] = {
    # key: (label, what it allows)
    "bookings.manage": ("Bookings", "See all bookings, check cars in, assign bay and technician, change status, cancel"),
    "jobcards.manage": ("Job cards", "Work on any job card (diagnosis, parts, labour, QC), deliver and cancel jobs"),
    "pickup.manage": ("Pickup & drop", "See pickup/drop requests, assign drivers, update their status"),
    "enquiries.manage": ("Enquiries", "Read and close contact-form messages"),
    "inventory.view": ("Parts (view)", "See parts and stock levels"),
    "inventory.manage": ("Parts (edit)", "Add, edit, delete and adjust parts; approve part requests"),
    "invoices.view": ("Invoices (view)", "See all invoices and payments"),
    "invoices.manage": ("Invoices (edit)", "Generate invoices and record or verify payments"),
    "pricing.manage": ("Pricing", "Change service, add-on and pickup/drop prices"),
    "catalog.manage": ("Catalogue", "Add, edit and hide car brands, models, variants, services and add-ons"),
    "coupons.manage": ("Coupons", "Create, edit and delete coupons"),
    "reviews.manage": ("Reviews", "Approve, hide and delete customer reviews"),
    "content.manage": ("Website content", "Change the website's offer banner, stats and team section"),
    "workshop.manage": ("Technicians & bays", "Edit technician details and bay status"),
    "workshop.setup": ("Workshop setup", "Add, rename and retire service bays (changes how many bookings fit in a slot)"),
    "reports.view": ("Reports", "See reports and completed service history"),
    "audit.view": ("Audit trail", "See who changed what, and when"),
    # In no preset: only the owner has it unless they grant it to someone.
    "credit.approve": ("Credit approval", "Approve letting a car go with money still owed"),
    "invoices.void": ("Void bills & refunds", "Cancel a wrong bill (a fresh one is made at once) and record money given back to customers"),
    "discounts.approve": ("Big discounts", "Give any discount on a bill (others are held to the owner's % limit) and set that limit"),
    "bills.setup": ("Bill letterhead & GSTIN", "Change the bill's letterhead, footer and GSTIN"),
}

# Holding the key on the left also grants the keys on the right.
IMPLIES: dict[str, tuple[str, ...]] = {
    "inventory.manage": ("inventory.view",),
    "invoices.manage": ("invoices.view",),
}

PRESETS: list[dict] = [
    {
        "id": "manager",
        "label": "Manager",
        "description": "Runs the workshop day to day. No pricing, coupons or audit trail.",
        "permissions": [
            "bookings.manage", "jobcards.manage", "pickup.manage", "enquiries.manage", "inventory.manage",
            "invoices.manage", "reviews.manage", "workshop.manage", "reports.view",
        ],
    },
    {
        "id": "front_desk",
        "label": "Front desk",
        "description": "Bookings, check-in, pickups and enquiries; can see invoices.",
        "permissions": ["bookings.manage", "pickup.manage", "enquiries.manage", "invoices.view"],
    },
    {
        "id": "accountant",
        "label": "Accountant",
        "description": "Invoices, payments and reports only.",
        "permissions": ["invoices.manage", "reports.view"],
    },
]

# Which permissions let a staff member *see* a whole area (read-only lists the area's screens need).
VIEW_BOOKINGS = ("bookings.manage", "jobcards.manage", "pickup.manage", "invoices.view")
VIEW_JOB_CARDS = ("jobcards.manage", "bookings.manage")
VIEW_PARTS = ("inventory.view", "jobcards.manage")
VIEW_PICKUPS = ("pickup.manage", "bookings.manage")
VIEW_ALL_VEHICLES = ("bookings.manage",)
VIEW_SERVICE_HISTORY = ("reports.view", "bookings.manage")
VIEW_WORKSHOP = ("bookings.manage", "jobcards.manage", "workshop.manage", "reports.view")


def clean_permissions(keys: Iterable[str]) -> list[str]:
    """Validate and de-duplicate keys as stored on the user. Raises ValueError on an unknown key."""
    unknown = sorted(set(keys) - set(PERMISSIONS))
    if unknown:
        raise ValueError(f"Unknown permission(s): {', '.join(unknown)}")
    return sorted(set(keys))


def effective_permissions(user: User) -> set[str]:
    if user.role == ADMIN:
        return set(PERMISSIONS)
    if user.role != STAFF:
        return set()
    granted = {k for k in (user.permissions or []) if k in PERMISSIONS}
    for key in list(granted):
        granted.update(IMPLIES.get(key, ()))
    return granted


def has_permission(user: User | None, *keys: str) -> bool:
    """True when the user holds at least one of the keys (admins hold all)."""
    if user is None:
        return False
    if user.role == ADMIN:
        return True
    return bool(effective_permissions(user) & set(keys))


def is_back_office(user: User | None) -> bool:
    return user is not None and user.role in (ADMIN, STAFF)


def serialize_user(user: User) -> dict:
    """User as the API returns it: `permissions` is the effective list (admins: all keys) and
    `grantedPermissions` the raw list stored for staff, which the owner edits."""
    data = serialize(user)
    data["grantedPermissions"] = sorted(user.permissions or []) if user.role == STAFF else []
    data["permissions"] = sorted(effective_permissions(user))
    data["mustChangePassword"] = bool(user.must_change_password)
    return data
