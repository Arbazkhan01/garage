"""Public catalogue + pricing + reviews + settings + coupons."""
import re
from datetime import date
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_optional_user, require_admin, require_permission
from ..permissions import has_permission
from ..models import ActiveOffer, Addon, CatalogService, Coupon, Review, ServicePackage, Setting, User, VehicleBrand
from ..schemas import AdvanceRulesIn, CouponIn, DiscountRulesIn, CouponValidateIn, PickupDropPricesIn, PricingQuoteIn, ReviewIn, SegmentPricesIn
from ..services import advances, billing, pricing
from ..services.common import inr, log_action, new_id
from ..utils import apply_updates, serialize, serialize_many

router = APIRouter(prefix="/api", tags=["catalog"])


@router.get("/services")
def list_services(category: str | None = None, db: Session = Depends(get_db)):
    q = select(CatalogService).where(CatalogService.active.is_(True))
    if category and category != "all":
        q = q.where(CatalogService.category == category)
    return serialize_many(db.scalars(q.order_by(CatalogService.id)))


@router.get("/services/{service_id}")
def get_service(service_id: str, db: Session = Depends(get_db)):
    return serialize(pricing.get_service(db, service_id))


@router.get("/addons")
def list_addons(db: Session = Depends(get_db)):
    return serialize_many(db.scalars(select(Addon).where(Addon.active.is_(True)).order_by(Addon.id)))


@router.get("/vehicle-brands")
def list_brands(db: Session = Depends(get_db)):
    """Every brand, hidden ones too, with `active` and per-model/variant `hidden` flags: the frontend prices
    old cars from the full list and offers only the visible ones in its car pickers."""
    return serialize_many(db.scalars(select(VehicleBrand).order_by(VehicleBrand.name)))


@router.get("/packages")
def list_packages(db: Session = Depends(get_db)):
    return serialize_many(db.scalars(select(ServicePackage).order_by(ServicePackage.id)))


@router.get("/offers")
def list_offers(db: Session = Depends(get_db)):
    return serialize_many(db.scalars(select(ActiveOffer).order_by(ActiveOffer.id)))


# ------------------------------------------------------------------ pricing & coupons
@router.post("/pricing/quote")
def price_quote(body: PricingQuoteIn, db: Session = Depends(get_db)):
    return pricing.calculate_pricing(
        db,
        service_id=body.service_id,
        brand_name=body.brand_name,
        model_name=body.model_name,
        variant_name=body.variant_name,
        addon_ids=body.addon_ids,
        pickup_drop=body.pickup_drop,
        coupon_code=body.coupon_code,
    )


# ------------------------------------------------------------------ price editing (pricing.manage)
_pricer = require_permission("pricing.manage")


def _price_text(old: str, economy: int) -> str:
    """Keep the marketing wording ("From", "Starting from") and swap in the new economy price."""
    new = f"₹{inr(economy)}"
    return re.sub(r"₹\s?[\d,]+", new, old, count=1) if "₹" in (old or "") else f"From {new}"


@router.put("/catalog/services/{service_id}/prices")
def set_service_prices(service_id: str, body: SegmentPricesIn, user: User = Depends(_pricer), db: Session = Depends(get_db)):
    service = db.get(CatalogService, service_id)
    if service is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Service not found")
    old = (service.base_price_economy, service.base_price_premium, service.base_price_luxury)
    service.base_price_economy, service.base_price_premium, service.base_price_luxury = body.economy, body.premium, body.luxury
    service.price_estimate = _price_text(service.price_estimate, body.economy)
    log_action(db, user.role, user.name, "UPDATE_PRICES",
               f"{service.title}: economy/premium/luxury {old[0]}/{old[1]}/{old[2]} -> {body.economy}/{body.premium}/{body.luxury}",
               user_id=user.id, entity="CatalogService", entity_id=service.id)
    db.commit()
    return serialize(service)


@router.put("/catalog/addons/{addon_id}/prices")
def set_addon_prices(addon_id: str, body: SegmentPricesIn, user: User = Depends(_pricer), db: Session = Depends(get_db)):
    addon = db.get(Addon, addon_id)
    if addon is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Add-on not found")
    old = (addon.price_economy, addon.price_premium, addon.price_luxury)
    addon.price_economy, addon.price_premium, addon.price_luxury = body.economy, body.premium, body.luxury
    log_action(db, user.role, user.name, "UPDATE_PRICES",
               f"Add-on {addon.title}: economy/premium/luxury {old[0]}/{old[1]}/{old[2]} -> {body.economy}/{body.premium}/{body.luxury}",
               user_id=user.id, entity="Addon", entity_id=addon.id)
    db.commit()
    return serialize(addon)


@router.put("/catalog/pickup-drop-prices")
def set_pickup_drop_prices(body: PickupDropPricesIn, user: User = Depends(_pricer), db: Session = Depends(get_db)):
    prices = {"garage_drop": 0, "pickup_only": body.pickup_only, "pickup_and_drop": body.pickup_and_drop}
    row = db.get(Setting, "pickup_drop_prices")
    old = dict(row.value) if row and row.value else dict(pricing.DEFAULT_PICKUP_DROP_PRICES)
    if row is None:
        db.add(Setting(key="pickup_drop_prices", value=prices))
    else:
        row.value = prices
    log_action(db, user.role, user.name, "UPDATE_PRICES",
               f"Pickup & drop: pickup only {old.get('pickup_only')} -> {body.pickup_only}, pickup and drop {old.get('pickup_and_drop')} -> {body.pickup_and_drop}",
               user_id=user.id, entity="Setting", entity_id="pickup_drop_prices")
    db.commit()
    return prices


@router.post("/coupons/validate")
def validate_coupon(body: CouponValidateIn, db: Session = Depends(get_db)):
    return pricing.validate_coupon(db, body.code, body.subtotal)


@router.get("/coupons")
def list_coupons(user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    """Staff with coupons.manage see every coupon; everyone else only currently valid ones."""
    q = select(Coupon).order_by(Coupon.code)
    if not has_permission(user, "coupons.manage"):
        q = q.where(Coupon.active.is_(True), Coupon.valid_until >= date.today().isoformat())
    return serialize_many(db.scalars(q))


@router.post("/coupons", status_code=status.HTTP_201_CREATED)
def create_coupon(body: CouponIn, admin: User = Depends(require_permission("coupons.manage")), db: Session = Depends(get_db)):
    code = body.code.strip().upper()
    if db.get(Coupon, code):
        raise HTTPException(status.HTTP_409_CONFLICT, "Coupon code already exists")
    coupon = Coupon(**{**body.model_dump(), "code": code})
    db.add(coupon)
    log_action(db, admin.role, admin.name, "CREATE_COUPON", f"Coupon {code} created.", user_id=admin.id, entity="Coupon", entity_id=code)
    db.commit()
    return serialize(coupon)


@router.put("/coupons/{code}")
def update_coupon(code: str, body: CouponIn, admin: User = Depends(require_permission("coupons.manage")), db: Session = Depends(get_db)):
    coupon = db.get(Coupon, code.upper())
    if coupon is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Coupon not found")
    for field, value in body.model_dump(exclude={"code"}).items():
        setattr(coupon, field, value)
    log_action(db, admin.role, admin.name, "UPDATE_COUPON", f"Coupon {coupon.code} updated.", user_id=admin.id, entity="Coupon", entity_id=coupon.code)
    db.commit()
    return serialize(coupon)


@router.delete("/coupons/{code}", status_code=status.HTTP_204_NO_CONTENT)
def delete_coupon(code: str, admin: User = Depends(require_permission("coupons.manage")), db: Session = Depends(get_db)):
    coupon = db.get(Coupon, code.upper())
    if coupon is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Coupon not found")
    db.delete(coupon)
    log_action(db, admin.role, admin.name, "DELETE_COUPON", f"Coupon {code.upper()} deleted.", user_id=admin.id, entity="Coupon", entity_id=code.upper())
    db.commit()


# ------------------------------------------------------------------ reviews
@router.get("/reviews")
def list_reviews(
    include_pending: bool = False,
    user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = select(Review).order_by(Review.date.desc(), Review.id)
    if not (include_pending and has_permission(user, "reviews.manage")):
        q = q.where(Review.approved.is_(True))
    return serialize_many(db.scalars(q))


@router.post("/reviews", status_code=status.HTTP_201_CREATED)
def submit_review(body: ReviewIn, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    review = Review(
        id=new_id("rev"),
        **body.model_dump(),
        avatar=(user.avatar if user and user.avatar else ""),
        approved=False,  # needs admin moderation
        date=date.today().isoformat(),
    )
    db.add(review)
    db.commit()
    return serialize(review)


@router.patch("/reviews/{review_id}")
def moderate_review(review_id: str, approved: bool, admin: User = Depends(require_permission("reviews.manage")), db: Session = Depends(get_db)):
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Review not found")
    review.approved = approved
    db.commit()
    return serialize(review)


@router.delete("/reviews/{review_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_review(review_id: str, admin: User = Depends(require_permission("reviews.manage")), db: Session = Depends(get_db)):
    review = db.get(Review, review_id)
    if review is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Review not found")
    db.delete(review)
    db.commit()


# ------------------------------------------------------------------ settings
@router.get("/advance-rules")
def get_advance_rules(staff: User = Depends(require_permission("bookings.manage", "pricing.manage", "invoices.manage")),
                      db: Session = Depends(get_db)):
    return advances.rules(db)


@router.put("/advance-rules")
def put_advance_rules(body: AdvanceRulesIn, owner: User = Depends(require_permission("pricing.manage")), db: Session = Depends(get_db)):
    """When work needs an advance before it starts (Part 3)."""
    saved = advances.save_rules(db, {"enabled": body.enabled, "quoteThreshold": body.quote_threshold, "percent": body.percent}, owner)
    db.commit()
    return saved


@router.get("/discount-rules")
def get_discount_rules(staff: User = Depends(require_permission("invoices.manage", "discounts.approve")),
                       db: Session = Depends(get_db)):
    """How big a discount the counter may give on a bill without the owner."""
    return billing.discount_rules(db)


@router.put("/discount-rules")
def put_discount_rules(body: DiscountRulesIn, owner: User = Depends(require_permission("discounts.approve")),
                       db: Session = Depends(get_db)):
    saved = billing.save_discount_rules(db, body.staff_max_percent, owner)
    db.commit()
    return saved


# Only these settings are public; internal rows (e.g. the daily reminder job's run markers) stay private.
PUBLIC_SETTINGS = ("brand_info", "garage", "pickup_drop_prices", "site_offer", "site_stats", "site_team")


@router.get("/settings")
def get_settings_public(db: Session = Depends(get_db)):
    """Garage info, GST rate, fees, pickup/drop prices."""
    return {row.key: row.value for row in db.scalars(select(Setting).where(Setting.key.in_(PUBLIC_SETTINGS)))}


@router.put("/settings")
def update_settings(body: dict[str, Any], admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    for key, value in body.items():
        row = db.get(Setting, key)
        if row is None:
            db.add(Setting(key=key, value=value))
        else:
            row.value = value
    log_action(db, "admin", admin.name, "UPDATE_SETTINGS", f"Settings updated: {', '.join(body)}", user_id=admin.id, entity="Setting")
    db.commit()
    return {row.key: row.value for row in db.scalars(select(Setting))}
