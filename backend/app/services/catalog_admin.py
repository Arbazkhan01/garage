"""Catalogue management: car brands/models/variants, services and add-ons.

Nothing here is ever deleted, only hidden: old bookings, invoices and customers' cars keep pointing at
the same names and ids, and a hidden model or variant still prices correctly (pricing.get_vehicle_specs
ignores the hidden flags). Hidden items just stop being offered for new bookings.
"""
import re

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Addon, CatalogService, User, VehicleBrand
from ..schemas import AddonIn, AddonUpdateIn, BrandIn, BrandUpdateIn, CatalogServiceIn, CatalogServiceUpdateIn
from .common import ServiceError, inr, log_action


def _log(db: Session, user: User, action: str, details: str, entity: str, entity_id: str) -> None:
    log_action(db, user.role, user.name, action, details, user_id=user.id, entity=entity, entity_id=entity_id)


def _slug(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:56] or "item"


def _free_id(db: Session, model, title: str) -> str:
    base = _slug(title)
    candidate, n = base, 2
    while db.get(model, candidate) is not None:
        candidate, n = f"{base}-{n}", n + 1
    return candidate


# ------------------------------------------------------------------ brands
def _models_json(body: BrandUpdateIn) -> list[dict]:
    return [m.model_dump(by_alias=True, exclude_none=True) for m in body.models]


def _check_nothing_removed(old: list[dict], new: list[dict]) -> None:
    """Models and variants may be added or hidden, never removed (old cars and bookings use their names)."""
    new_models = {m["name"].lower(): m for m in new}
    for model in old:
        kept = new_models.get(model["name"].lower())
        if kept is None:
            raise ServiceError(f"Model '{model['name']}' can't be deleted; hide it instead.")
        kept_variants = {v["name"].lower() for v in kept.get("variants", [])}
        for variant in model.get("variants", []):
            if variant["name"].lower() not in kept_variants:
                raise ServiceError(f"Variant '{variant['name']}' of {model['name']} can't be deleted; hide it instead.")


def _find_brand(db: Session, name: str) -> VehicleBrand | None:
    return db.scalar(select(VehicleBrand).where(func.lower(VehicleBrand.name) == name.strip().lower()))


def add_brand(db: Session, user: User, body: BrandIn) -> VehicleBrand:
    if _find_brand(db, body.name) is not None:
        raise ServiceError(f"A brand called '{body.name}' already exists.", 409)
    brand = VehicleBrand(name=body.name, country=body.country, category=body.category, logo=body.logo,
                         models=_models_json(body), active=body.active)
    db.add(brand)
    _log(db, user, "CATALOG_ADD_BRAND", f"Added brand {brand.name} with {len(brand.models)} model(s)", "VehicleBrand", brand.name)
    db.commit()
    return brand


def _brand_changes(brand: VehicleBrand, body: BrandUpdateIn, new_models: list[dict]) -> str:
    old = {m["name"].lower(): m for m in brand.models or []}
    notes: list[str] = []
    if brand.category != body.category:
        notes.append(f"segment {brand.category} -> {body.category}")
    if brand.active != body.active:
        notes.append("shown" if body.active else "hidden")
    for model in new_models:
        before = old.get(model["name"].lower())
        if before is None:
            notes.append(f"added model {model['name']}")
            continue
        if bool(before.get("hidden")) != bool(model.get("hidden")):
            notes.append(f"{'hid' if model.get('hidden') else 'showed'} model {model['name']}")
        old_variants = {v["name"].lower(): v for v in before.get("variants", [])}
        for v in model["variants"]:
            prev = old_variants.get(v["name"].lower())
            if prev is None:
                notes.append(f"added variant {model['name']} {v['name']}")
            elif bool(prev.get("hidden")) != bool(v.get("hidden")):
                notes.append(f"{'hid' if v.get('hidden') else 'showed'} variant {model['name']} {v['name']}")
    return "; ".join(notes) or "details edited"


def update_brand(db: Session, user: User, name: str, body: BrandUpdateIn) -> VehicleBrand:
    brand = _find_brand(db, name)
    if brand is None:
        raise ServiceError("Brand not found", 404)
    new_models = _models_json(body)
    _check_nothing_removed(brand.models or [], new_models)
    details = _brand_changes(brand, body, new_models)
    brand.country, brand.category, brand.logo, brand.active = body.country, body.category, body.logo, body.active
    brand.models = new_models
    _log(db, user, "CATALOG_EDIT_BRAND", f"{brand.name}: {details}", "VehicleBrand", brand.name)
    db.commit()
    return brand


# ------------------------------------------------------------------ services
def add_service(db: Session, user: User, body: CatalogServiceIn) -> CatalogService:
    data = body.model_dump()
    service = CatalogService(id=_free_id(db, CatalogService, body.title), **data)
    service.price_estimate = f"From ₹{inr(body.base_price_economy)}"
    db.add(service)
    _log(db, user, "CATALOG_ADD_SERVICE",
         f"Added service {service.title} ({body.base_price_economy}/{body.base_price_premium}/{body.base_price_luxury})",
         "CatalogService", service.id)
    db.commit()
    return service


def update_service(db: Session, user: User, service_id: str, body: CatalogServiceUpdateIn) -> CatalogService:
    service = db.get(CatalogService, service_id)
    if service is None:
        raise ServiceError("Service not found", 404)
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    for key, value in changes.items():
        setattr(service, key, value)
    note = ("shown" if service.active else "hidden") if "active" in changes else "details edited"
    _log(db, user, "CATALOG_EDIT_SERVICE", f"{service.title}: {note}", "CatalogService", service.id)
    db.commit()
    return service


# ------------------------------------------------------------------ add-ons
def add_addon(db: Session, user: User, body: AddonIn) -> Addon:
    addon = Addon(id=_free_id(db, Addon, body.title), **body.model_dump())
    db.add(addon)
    _log(db, user, "CATALOG_ADD_ADDON",
         f"Added add-on {addon.title} ({body.price_economy}/{body.price_premium}/{body.price_luxury})", "Addon", addon.id)
    db.commit()
    return addon


def update_addon(db: Session, user: User, addon_id: str, body: AddonUpdateIn) -> Addon:
    addon = db.get(Addon, addon_id)
    if addon is None:
        raise ServiceError("Add-on not found", 404)
    changes = body.model_dump(exclude_unset=True, exclude_none=True)
    for key, value in changes.items():
        setattr(addon, key, value)
    note = ("shown" if addon.active else "hidden") if "active" in changes else "details edited"
    _log(db, user, "CATALOG_EDIT_ADDON", f"Add-on {addon.title}: {note}", "Addon", addon.id)
    db.commit()
    return addon
