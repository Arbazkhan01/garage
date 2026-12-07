"""The bill's letterhead, footer and GSTIN, set by the owner (bills.setup) and stored in the `bill_settings` setting.

Empty letterhead fields fall back to the garage details in `brand_info` (from frontend/site.config.ts), so a garage
that never opened the editor still gets a complete bill. The GSTIN has no fallback: no GSTIN set means none on bills.
"""
from sqlalchemy.orm import Session

from ..models import Invoice, Setting, User
from .common import log_action

KEY = "bill_settings"
# The placeholder older bills were stamped with before the owner could set a real one. Never shown.
FAKE_GSTIN = "27AAACT2026Q1Z5"

# setting field -> brand_info field it falls back to
_FALLBACK = {
    "businessName": "name", "tagline": "tagline", "address": "address",
    "phone": "phoneDisplay", "email": "email", "website": "siteUrl",
}


def _brand(db: Session) -> dict:
    row = db.get(Setting, "brand_info")
    return (row.value or {}) if row else {}


def get(db: Session) -> dict:
    row = db.get(Setting, KEY)
    saved = (row.value or {}) if row else {}
    brand = _brand(db)
    out = {key: (saved.get(key) or brand.get(src) or "") for key, src in _FALLBACK.items()}
    out["gstin"] = saved.get("gstin") or ""
    out["footerLines"] = list(saved.get("footerLines") or [])
    out["signatureText"] = saved.get("signatureText") or ""
    return out


def save(db: Session, body, owner: User) -> dict:
    value = body.model_dump(by_alias=True)
    row = db.get(Setting, KEY)
    if row is None:
        db.add(Setting(key=KEY, value=value))
    else:
        row.value = value
    log_action(db, owner.role, owner.name, "UPDATE_BILL_SETTINGS",
               f"Bill letterhead saved (GSTIN {value['gstin'] or 'none'})", user_id=owner.id, entity="Setting", entity_id=KEY)
    db.flush()
    return get(db)


def gstin(db: Session) -> str:
    return get(db)["gstin"]


def shown_gstin(inv: Invoice) -> str | None:
    """The GSTIN to print on this bill: the one it was made with, never the old placeholder."""
    value = (inv.gstin or "").strip()
    return value if value and value != FAKE_GSTIN else None
