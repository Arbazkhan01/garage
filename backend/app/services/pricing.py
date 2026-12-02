"""Pricing engine (port of frontend/src/services/pricingService.ts, reading the catalogue from MySQL)."""
from datetime import date
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import GST_RATE
from ..models import Addon, CatalogService, Coupon, Setting, VehicleBrand
from .common import ServiceError, inr, js_round

DEFAULT_PICKUP_DROP_PRICES = {"garage_drop": 0, "pickup_only": 299, "pickup_and_drop": 499}


def pickup_drop_prices(db: Session) -> dict[str, int]:
    row = db.get(Setting, "pickup_drop_prices")
    return row.value if row and row.value else DEFAULT_PICKUP_DROP_PRICES


def get_vehicle_specs(db: Session, brand_name: str | None, model_name: str | None, variant_name: str | None) -> tuple[str, float]:
    """Returns (category, trim multiplier)."""
    if not brand_name:
        return "premium", 1.0
    brand = db.scalar(select(VehicleBrand).where(VehicleBrand.name.ilike(brand_name)))
    if brand is None:
        return "economy", 1.0
    if not model_name:
        return brand.category, 1.0
    model = next((m for m in brand.models if m["name"].lower() == model_name.lower()), None)
    if model is None:
        return brand.category, 1.0
    multiplier = 1.0
    if variant_name and model.get("variants"):
        variant = next((v for v in model["variants"] if v["name"].lower() == variant_name.lower()), None)
        if variant:
            multiplier = variant.get("multiplier", 1.0)
    return model["category"], multiplier


def _find_coupon(db: Session, code: str) -> Coupon | None:
    coupon = db.get(Coupon, code.strip().upper())
    if coupon is None or not coupon.active:
        return None
    if coupon.valid_until and coupon.valid_until < date.today().isoformat():
        return None
    return coupon


def _discount_for(coupon: Coupon, subtotal: float) -> int:
    if coupon.discount_type == "percentage":
        raw = subtotal * coupon.value / 100
        amount = min(raw, coupon.max_discount) if coupon.max_discount else raw
    else:
        amount = coupon.value
    return js_round(amount)


def get_service(db: Session, service_id: str) -> CatalogService:
    service = db.get(CatalogService, service_id)
    if service is None:
        raise ServiceError(f"Unknown service '{service_id}'", 404)
    return service


def calculate_pricing(
    db: Session,
    *,
    service_id: str,
    brand_name: str | None = None,
    model_name: str | None = None,
    variant_name: str | None = None,
    addon_ids: list[str] | None = None,
    pickup_drop: str = "garage_drop",
    coupon_code: str | None = None,
) -> dict[str, Any]:
    category, multiplier = get_vehicle_specs(db, brand_name, model_name, variant_name)
    service = get_service(db, service_id)

    base_raw = {"economy": service.base_price_economy, "premium": service.base_price_premium, "luxury": service.base_price_luxury}[category]
    adjusted_base = js_round(base_raw * multiplier / 50) * 50
    parts_estimate = js_round(adjusted_base * 0.35 / 50) * 50
    labour_charges = js_round(adjusted_base * 0.25 / 50) * 50

    addons_total = 0
    if addon_ids:
        for addon in db.scalars(select(Addon).where(Addon.id.in_(addon_ids))):
            addons_total += {"economy": addon.price_economy, "premium": addon.price_premium, "luxury": addon.price_luxury}[category]

    pickup_drop_fee = pickup_drop_prices(db).get(pickup_drop, 0)
    subtotal = adjusted_base + parts_estimate + labour_charges + addons_total + pickup_drop_fee

    discount = 0
    applied = None
    if coupon_code:
        coupon = _find_coupon(db, coupon_code)
        if coupon and subtotal >= coupon.min_order:
            applied = coupon
            discount = _discount_for(coupon, subtotal)

    discounted = max(0, subtotal - discount)
    gst_amount = js_round(discounted * GST_RATE)

    result: dict[str, Any] = {
        "serviceBasePrice": adjusted_base,
        "partsEstimate": parts_estimate,
        "labourCharges": labour_charges,
        "addonsTotal": addons_total,
        "pickupDropFee": pickup_drop_fee,
        "subtotal": subtotal,
        "discountAmount": discount,
        "gstAmount": gst_amount,
        "grandTotal": discounted + gst_amount,
        "isInspectionSubject": service.is_inspection_dependent,
    }
    if applied:
        result["couponCode"] = applied.code
    return result


def validate_coupon(db: Session, code: str, subtotal: float) -> dict[str, Any]:
    if not code or not code.strip():
        return {"valid": False, "discountAmount": 0, "message": "Please enter a coupon code."}
    coupon = _find_coupon(db, code)
    if coupon is None:
        return {"valid": False, "discountAmount": 0, "message": "Invalid or expired coupon code."}
    if subtotal < coupon.min_order:
        return {
            "valid": False,
            "discountAmount": 0,
            "message": f"Minimum order of ₹{inr(coupon.min_order)} required for {coupon.code}.",
        }
    discount = _discount_for(coupon, subtotal)
    return {
        "valid": True,
        "discountAmount": discount,
        "message": f"Coupon {coupon.code} applied! Saved ₹{inr(discount)}",
        "couponCode": coupon.code,
    }
