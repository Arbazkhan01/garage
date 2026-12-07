"""The bill's letterhead, footer and GSTIN, set by the owner (bills.setup) and stored in the `bill_settings` setting.

Empty letterhead fields fall back to the garage details in `brand_info` (from frontend/site.config.ts), so a garage
that never opened the editor still gets a complete bill. The GSTIN has no fallback: no GSTIN set means none on bills.
"""
import base64
import binascii
import io

from PIL import Image, UnidentifiedImageError
from sqlalchemy.orm import Session

from ..models import Invoice, Setting, User
from ..schemas import BillShowIn
from .common import ServiceError, log_action

KEY = "bill_settings"
IMAGES_KEY = "bill_images"  # {"signature": base64 PNG, "stamp": base64 PNG}, kept apart so saving the letterhead never drops them
IMAGE_KINDS = ("signature", "stamp")
MAX_IMAGE_BYTES = 500 * 1024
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
    out["show"] = BillShowIn.model_validate(saved.get("show") or {}).model_dump(by_alias=True)
    stored = _stored_images(db)
    for kind in IMAGE_KINDS:
        out[f"{kind}Image"] = f"data:image/png;base64,{stored[kind]}" if stored.get(kind) else ""
    return out


def _stored_images(db: Session) -> dict:
    row = db.get(Setting, IMAGES_KEY)
    return dict(row.value or {}) if row else {}


def images(db: Session) -> dict[str, bytes]:
    """The signature and stamp as PNG bytes, for the PDFs (only the ones uploaded)."""
    return {kind: base64.b64decode(value) for kind, value in _stored_images(db).items() if kind in IMAGE_KINDS and value}


def _clean_png(data_url: str) -> str:
    """PNG or JPEG in, a small PNG (base64) out: checked by actually decoding it, resized, metadata dropped."""
    head, _, payload = data_url.partition(",")
    if not head.startswith("data:image/") or ";base64" not in head or not payload:
        raise ServiceError("Upload a PNG or JPG image", 422)
    try:
        raw = base64.b64decode(payload, validate=True)
    except (binascii.Error, ValueError):
        raise ServiceError("Upload a PNG or JPG image", 422)
    if len(raw) > MAX_IMAGE_BYTES:
        raise ServiceError("The image is too big: keep it under 500 KB", 422)
    try:
        img = Image.open(io.BytesIO(raw))
        if img.format not in ("PNG", "JPEG") or img.width * img.height > 25_000_000:
            raise ServiceError("Upload a PNG or JPG image", 422)
        img.load()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise ServiceError("Upload a PNG or JPG image", 422)
    img = img.convert("RGBA")
    img.thumbnail((900, 450))
    out = io.BytesIO()
    img.save(out, "PNG", optimize=True)
    return base64.b64encode(out.getvalue()).decode()


def save_image(db: Session, kind: str, data_url: str, owner: User) -> dict:
    if kind not in IMAGE_KINDS:
        raise ServiceError("Only a signature or a stamp can be uploaded", 422)
    stored = _stored_images(db)
    stored[kind] = _clean_png(data_url)
    _put_images(db, stored)
    log_action(db, owner.role, owner.name, "UPDATE_BILL_SETTINGS", f"Company {kind} image uploaded",
               user_id=owner.id, entity="Setting", entity_id=IMAGES_KEY)
    db.flush()
    return get(db)


def delete_image(db: Session, kind: str, owner: User) -> dict:
    if kind not in IMAGE_KINDS:
        raise ServiceError("Only a signature or a stamp can be removed", 422)
    stored = _stored_images(db)
    stored.pop(kind, None)
    _put_images(db, stored)
    log_action(db, owner.role, owner.name, "UPDATE_BILL_SETTINGS", f"Company {kind} image removed",
               user_id=owner.id, entity="Setting", entity_id=IMAGES_KEY)
    db.flush()
    return get(db)


def _put_images(db: Session, value: dict) -> None:
    row = db.get(Setting, IMAGES_KEY)
    if row is None:
        db.add(Setting(key=IMAGES_KEY, value=value))
    else:
        row.value = value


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
