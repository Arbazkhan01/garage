"""SQLAlchemy models. One table per localStorage collection in the frontend.

Nested structures that the frontend stores inline (line items, price breakdowns, inspection
categories, ...) are kept in JSON columns; everything that is queried/filtered is a real column.
Column names are snake_case; the API serialises them to camelCase to match frontend/src/types.ts.
"""
from datetime import datetime, timezone
from typing import Any, Optional

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, Text, text
from sqlalchemy.orm import Mapped, mapped_column

from .database import Base


def utcnow() -> datetime:
    """Naive UTC timestamp (MySQL DATETIME has no tz)."""
    return datetime.now(timezone.utc).replace(tzinfo=None)


Str = String  # shorthand


# ---------------------------------------------------------------- users / auth
class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    email: Mapped[str] = mapped_column(String(190), unique=True, index=True)
    phone: Mapped[str] = mapped_column(String(32), index=True, default="")
    role: Mapped[str] = mapped_column(String(20), default="customer", index=True)  # see app/permissions.py ROLES
    # Only used when role == "staff": the permission keys from app/permissions.py. NULL = none.
    permissions: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    avatar: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    member_since: Mapped[str] = mapped_column(String(64), default="")
    password_hash: Mapped[str] = mapped_column(String(100))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    # Set when the owner creates the account or resets its password: only /auth/me and change-password work until then.
    must_change_password: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("0"))
    # Stored in every token; bumping it logs the user out everywhere (password change/reset, deactivation).
    token_version: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))
    last_login_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    reg_number: Mapped[str] = mapped_column(String(32), index=True)
    brand: Mapped[str] = mapped_column(String(80))
    model: Mapped[str] = mapped_column(String(80))
    variant: Mapped[str] = mapped_column(String(120), default="")
    year: Mapped[int] = mapped_column(Integer, default=0)
    fuel_type: Mapped[str] = mapped_column(String(20), default="Petrol")
    current_km: Mapped[int] = mapped_column(Integer, default=0)
    vin: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    last_service_date: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    next_service_due_km: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    next_service_due_date: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    insurance_expiry: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    puc_expiry: Mapped[Optional[str]] = mapped_column(String(20), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


# ---------------------------------------------------------------- catalogue
class CatalogService(Base):
    """Marketing + pricing catalogue (frontend: COMPREHENSIVE_SERVICES)."""
    __tablename__ = "catalog_services"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(32), index=True)
    short_desc: Mapped[str] = mapped_column(Text, default="")
    detailed_desc: Mapped[str] = mapped_column(Text, default="")
    duration: Mapped[str] = mapped_column(String(64), default="")
    price_estimate: Mapped[str] = mapped_column(String(64), default="")
    icon_name: Mapped[str] = mapped_column(String(64), default="")
    image: Mapped[str] = mapped_column(String(500), default="")
    features: Mapped[list] = mapped_column(JSON, default=list)
    base_price_economy: Mapped[int] = mapped_column(Integer, default=0)
    base_price_premium: Mapped[int] = mapped_column(Integer, default=0)
    base_price_luxury: Mapped[int] = mapped_column(Integer, default=0)
    is_inspection_dependent: Mapped[bool] = mapped_column(Boolean, default=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Addon(Base):
    __tablename__ = "addons"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    category: Mapped[str] = mapped_column(String(32), default="")
    price_economy: Mapped[int] = mapped_column(Integer, default=0)
    price_premium: Mapped[int] = mapped_column(Integer, default=0)
    price_luxury: Mapped[int] = mapped_column(Integer, default=0)
    duration: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("1"))


class VehicleBrand(Base):
    """Brand with its nested models/variants kept as JSON (read-mostly reference data).
    Models and variants are never removed, only hidden (`"hidden": true` in the JSON), so old cars still price."""
    __tablename__ = "vehicle_brands"

    name: Mapped[str] = mapped_column(String(80), primary_key=True)
    country: Mapped[str] = mapped_column(String(64), default="")
    category: Mapped[str] = mapped_column(String(20), default="economy")
    logo: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    models: Mapped[list] = mapped_column(JSON, default=list)
    active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("1"))


class ServicePackage(Base):
    __tablename__ = "service_packages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    category: Mapped[str] = mapped_column(String(20), default="all")
    description: Mapped[str] = mapped_column(Text, default="")
    services: Mapped[list] = mapped_column(JSON, default=list)
    parts_included: Mapped[list] = mapped_column(JSON, default=list)
    original_price: Mapped[int] = mapped_column(Integer, default=0)
    package_price: Mapped[int] = mapped_column(Integer, default=0)
    savings: Mapped[int] = mapped_column(Integer, default=0)
    popular: Mapped[bool] = mapped_column(Boolean, default=False)


class Coupon(Base):
    __tablename__ = "coupons"

    code: Mapped[str] = mapped_column(String(40), primary_key=True)
    description: Mapped[str] = mapped_column(Text, default="")
    discount_type: Mapped[str] = mapped_column(String(16))  # percentage | flat
    value: Mapped[float] = mapped_column(Float)
    min_order: Mapped[int] = mapped_column(Integer, default=0)
    max_discount: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    valid_until: Mapped[str] = mapped_column(String(20), default="")
    applicable_services: Mapped[Optional[list]] = mapped_column(JSON, nullable=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class ActiveOffer(Base):
    __tablename__ = "active_offers"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    description: Mapped[str] = mapped_column(Text, default="")
    discount_text: Mapped[str] = mapped_column(String(80), default="")
    code: Mapped[str] = mapped_column(String(40), default="")
    valid_until: Mapped[str] = mapped_column(String(20), default="")
    applicable_brands: Mapped[list] = mapped_column(JSON, default=list)


class Review(Base):
    __tablename__ = "reviews"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    location: Mapped[str] = mapped_column(String(120), default="")
    car_model: Mapped[str] = mapped_column(String(120), default="")
    rating: Mapped[int] = mapped_column(Integer, default=5)
    quote: Mapped[str] = mapped_column(Text, default="")
    service_type: Mapped[str] = mapped_column(String(120), default="")
    avatar: Mapped[str] = mapped_column(String(500), default="")
    approved: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    date: Mapped[str] = mapped_column(String(20), default="")


class Setting(Base):
    """Key/value settings (garage info, GST, pickup/drop prices, ...)."""
    __tablename__ = "settings"

    key: Mapped[str] = mapped_column(String(80), primary_key=True)
    value: Mapped[Any] = mapped_column(JSON)


# ---------------------------------------------------------------- workshop resources
class Technician(Base):
    __tablename__ = "technicians"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(120), default="")
    specialization: Mapped[str] = mapped_column(String(255), default="")
    experience_years: Mapped[int] = mapped_column(Integer, default=0)
    active_jobs: Mapped[int] = mapped_column(Integer, default=0)
    completed_jobs: Mapped[int] = mapped_column(Integer, default=0)
    rating: Mapped[float] = mapped_column(Float, default=0)
    phone: Mapped[str] = mapped_column(String(32), default="")
    avatar: Mapped[str] = mapped_column(String(500), default="")
    status: Mapped[str] = mapped_column(String(20), default="available")  # available|busy|off_duty
    shift_start: Mapped[str] = mapped_column(String(5), default="09:00", server_default="09:00")  # HH:MM, IST
    shift_end: Mapped[str] = mapped_column(String(5), default="18:30", server_default="18:30")


class ServiceBay(Base):
    __tablename__ = "service_bays"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(64), unique=True)
    type: Mapped[str] = mapped_column(String(32), default="Mechanical")
    status: Mapped[str] = mapped_column(String(20), default="empty")  # empty|occupied|maintenance
    current_booking_id: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    vehicle_model: Mapped[Optional[str]] = mapped_column(String(160), nullable=True)
    technician_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    # Retired bays are kept (old bookings name them) but no longer count towards slot capacity.
    active: Mapped[bool] = mapped_column(Boolean, default=True, server_default=text("1"))


# ---------------------------------------------------------------- bookings & workflow
class Booking(Base):
    __tablename__ = "bookings"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)  # TORQX-2026-00482
    user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    customer_name: Mapped[str] = mapped_column(String(120))
    customer_phone: Mapped[str] = mapped_column(String(32))
    customer_email: Mapped[str] = mapped_column(String(190), index=True)
    customer_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    vehicle_brand: Mapped[str] = mapped_column(String(80))
    vehicle_model: Mapped[str] = mapped_column(String(80))
    vehicle_variant: Mapped[str] = mapped_column(String(120), default="Standard")
    vehicle_reg_number: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    fuel_type: Mapped[str] = mapped_column(String(20), default="Petrol")
    service_id: Mapped[str] = mapped_column(String(64))
    service_name: Mapped[str] = mapped_column(String(160))
    addon_ids: Mapped[list] = mapped_column(JSON, default=list)
    service_date: Mapped[str] = mapped_column(String(20), index=True)
    service_time: Mapped[str] = mapped_column(String(32))
    pickup_drop: Mapped[str] = mapped_column(String(24), default="garage_drop")
    pickup_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    additional_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(32), default="BOOKING_CONFIRMED", index=True)
    job_card_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    job_card_number: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    technician_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    bay_number: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    delivery_type: Mapped[Optional[str]] = mapped_column(String(24), nullable=True)
    delivery_timestamp: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    driver_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    price_breakdown: Mapped[dict] = mapped_column(JSON, default=dict)
    estimated_completion: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)
    # Part 3: when work first started (the advance gate applies only before this), and the owner's override.
    work_started_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    advance_override_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    advance_override_by: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    advance_override_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)


class Inspection(Base):
    __tablename__ = "inspections"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), unique=True)
    technician_id: Mapped[str] = mapped_column(String(64), default="")
    technician_name: Mapped[str] = mapped_column(String(160), default="")
    vehicle_reg: Mapped[str] = mapped_column(String(32), default="")
    vehicle_name: Mapped[str] = mapped_column(String(160), default="")
    odometer: Mapped[int] = mapped_column(Integer, default=0)
    date: Mapped[str] = mapped_column(String(20), default="")
    categories: Mapped[dict] = mapped_column(JSON, default=dict)  # engine, brakes, tyres, battery, suspension, ac
    overall_health_score: Mapped[int] = mapped_column(Integer, default=0)
    technician_notes: Mapped[str] = mapped_column(Text, default="")
    recommendations: Mapped[list] = mapped_column(JSON, default=list)


class Quotation(Base):
    __tablename__ = "quotations"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(ForeignKey("bookings.id", ondelete="CASCADE"), unique=True)
    quotation_number: Mapped[str] = mapped_column(String(64), unique=True)
    date: Mapped[str] = mapped_column(String(20), default="")
    items: Mapped[list] = mapped_column(JSON, default=list)
    subtotal: Mapped[int] = mapped_column(Integer, default=0)
    gst: Mapped[int] = mapped_column(Integer, default=0)
    total: Mapped[int] = mapped_column(Integer, default=0)
    status: Mapped[str] = mapped_column(String(24), default="pending")
    customer_notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    share_token: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, unique=True, index=True)


class JobCard(Base):
    __tablename__ = "job_cards"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    job_card_number: Mapped[str] = mapped_column(String(40), unique=True)
    booking_id: Mapped[str] = mapped_column(String(40), index=True)
    customer_name: Mapped[str] = mapped_column(String(120))
    customer_phone: Mapped[str] = mapped_column(String(32))
    customer_email: Mapped[str] = mapped_column(String(190), index=True)
    customer_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    vehicle_brand: Mapped[str] = mapped_column(String(80))
    vehicle_model: Mapped[str] = mapped_column(String(80))
    vehicle_variant: Mapped[str] = mapped_column(String(120), default="")
    vehicle_reg_number: Mapped[str] = mapped_column(String(32), default="")
    service_advisor: Mapped[str] = mapped_column(String(160), default="")
    assigned_technician_id: Mapped[str] = mapped_column(String(64), index=True, default="")
    assigned_technician_name: Mapped[str] = mapped_column(String(160), default="")
    service_bay: Mapped[str] = mapped_column(String(64), default="")
    check_in_date: Mapped[str] = mapped_column(String(64), default="")
    expected_delivery_date: Mapped[str] = mapped_column(String(64), default="")
    current_km: Mapped[int] = mapped_column(Integer, default=0)
    customer_complaint: Mapped[str] = mapped_column(Text, default="")
    technician_diagnosis: Mapped[str] = mapped_column(Text, default="")
    work_required: Mapped[list] = mapped_column(JSON, default=list)
    parts_required: Mapped[list] = mapped_column(JSON, default=list)
    labour: Mapped[list] = mapped_column(JSON, default=list)
    additional_work: Mapped[list] = mapped_column(JSON, default=list)
    inspection_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    quotation_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    invoice_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    approval_status: Mapped[str] = mapped_column(String(20), default="NOT_REQUIRED")
    payment_status: Mapped[str] = mapped_column(String(20), default="PENDING")
    job_status: Mapped[str] = mapped_column(String(32), default="VEHICLE_RECEIVED", index=True)
    notes: Mapped[list] = mapped_column(JSON, default=list)
    photos: Mapped[list] = mapped_column(JSON, default=list)
    # When the technician's work ended (QC passed / marked complete); drives the performance stats.
    work_completed_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    # Secret for the public receipt link (/api/job-card-receipts/<token>); made on first share, replaced by "New link".
    share_token: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, unique=True, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class QualityCheck(Base):
    __tablename__ = "quality_checks"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    job_card_id: Mapped[str] = mapped_column(ForeignKey("job_cards.id", ondelete="CASCADE"), index=True)
    inspector_name: Mapped[str] = mapped_column(String(160))
    items: Mapped[dict] = mapped_column(JSON, default=dict)
    overall_status: Mapped[str] = mapped_column(String(8))  # PASS | FAIL
    failure_reasons: Mapped[list] = mapped_column(JSON, default=list)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


# ---------------------------------------------------------------- money
class Invoice(Base):
    __tablename__ = "invoices"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    invoice_number: Mapped[str] = mapped_column(String(64), unique=True)
    booking_id: Mapped[str] = mapped_column(String(40), index=True)
    job_card_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    job_card_number: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    date: Mapped[str] = mapped_column(String(20), default="")
    customer_name: Mapped[str] = mapped_column(String(120))
    customer_phone: Mapped[str] = mapped_column(String(32))
    customer_email: Mapped[str] = mapped_column(String(190), index=True)
    customer_address: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    vehicle_details: Mapped[str] = mapped_column(String(255), default="")
    vehicle_reg: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    items: Mapped[list] = mapped_column(JSON, default=list)
    subtotal: Mapped[int] = mapped_column(Integer, default=0)
    discount: Mapped[int] = mapped_column(Integer, default=0)
    coupon_code: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    gst: Mapped[int] = mapped_column(Integer, default=0)
    cgst: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    sgst: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    gstin: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    sac_code: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    total: Mapped[int] = mapped_column(Integer, default=0)
    paid_amount: Mapped[int] = mapped_column(Integer, default=0)
    remaining_amount: Mapped[int] = mapped_column(Integer, default=0)
    # Settlement waivers by the owner (never part of paid_amount: cash stays true). remaining = total - paid - waived.
    waived_amount: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # Part 4: what a cashless insurer pays (from the claim's approved amount). Not the customer's debt.
    insurer_share: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    payment_status: Mapped[str] = mapped_column(String(20), default="pending", index=True)
    payment_method: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    transaction_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    paid_at: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    # Discount given at the counter (on top of a booking coupon, which is the rest of `discount`). Before GST.
    extra_discount: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    discount_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    # Money received above the bill (an advance bigger than the bill): never in paid_amount, owed back to the customer.
    extra_received: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # What the garage owes the customer: extra_received + anything paid above the customer's part. Set by refresh_status.
    refund_due: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    # A voided bill stays on record (GST numbering) with payment_status "void"; replaced_by is the fresh bill.
    voided_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    voided_by: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    void_reason: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    replaced_by: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    # Secret for the public bill link (/api/bills/<token>); made on first share, replaced by "New link".
    share_token: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, unique=True, index=True)


class Refund(Base):
    """Money the garage gave back to a customer (lowers refund_due; the part beyond extra_received lowers paid_amount)."""
    __tablename__ = "refunds"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    invoice_id: Mapped[str] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), index=True)
    booking_id: Mapped[str] = mapped_column(String(40), index=True)
    amount: Mapped[int] = mapped_column(Integer)
    method: Mapped[str] = mapped_column(String(32))
    reference: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    recorded_by: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class Payment(Base):
    """Every payment attempt against an invoice (invoices keep only the latest summary)."""
    __tablename__ = "payments"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    # NULL = paid before the bill existed (advance); attached to the invoice when it is made.
    invoice_id: Mapped[Optional[str]] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), nullable=True, index=True)
    booking_id: Mapped[Optional[str]] = mapped_column(String(40), nullable=True, index=True)
    amount: Mapped[int] = mapped_column(Integer)
    method: Mapped[str] = mapped_column(String(32))
    transaction_id: Mapped[str] = mapped_column(String(80))
    status: Mapped[str] = mapped_column(String(16), default="success")  # pending|success|rejected|failed
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    # upi = customer claimed a UPI transfer (staff verify it), razorpay = online checkout, counter = recorded by staff,
    # driver = collected by a driver at the drop (staff verify it; payer_name is then the driver who holds the money)
    gateway: Mapped[Optional[str]] = mapped_column(String(16), nullable=True)
    utr: Mapped[Optional[str]] = mapped_column(String(32), nullable=True, index=True)  # UPI reference number
    gateway_order_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    payer_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    verified_by: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    verified_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class DueApproval(Base):
    """Credit: a request to let a car go with money still owed on its invoice, and the owner's decision."""
    __tablename__ = "due_approvals"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    invoice_id: Mapped[str] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), index=True)
    booking_id: Mapped[str] = mapped_column(String(40), index=True)
    amount: Mapped[int] = mapped_column(Integer)  # uncovered balance when requested
    reason: Mapped[str] = mapped_column(Text)
    promise_date: Mapped[str] = mapped_column(String(10))  # YYYY-MM-DD
    source: Mapped[str] = mapped_column(String(16))  # counter | driver
    pickup_request_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    requested_by_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    requested_by_name: Mapped[str] = mapped_column(String(120))
    requested_by_role: Mapped[str] = mapped_column(String(16))
    status: Mapped[str] = mapped_column(String(16), default="pending", index=True)  # pending|approved|rejected|cancelled
    decided_by_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    decided_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    decision_note: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


class InvoiceWaiver(Base):
    """Part of a bill's balance the owner let go (a settlement). Undo puts it back on the bill."""
    __tablename__ = "invoice_waivers"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    invoice_id: Mapped[str] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), index=True)
    booking_id: Mapped[str] = mapped_column(String(40), index=True)
    amount: Mapped[int] = mapped_column(Integer)
    reason: Mapped[str] = mapped_column(Text)
    request_id: Mapped[Optional[str]] = mapped_column(String(80), nullable=True)
    source: Mapped[str] = mapped_column(String(16), default="owner", server_default="owner")  # owner | insurer_short
    created_by_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    created_by_name: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    undone_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    undone_by_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)


class InsuranceClaim(Base):
    """One insurance claim per booking. Cashless: the insurer pays `approved_amount` to the garage.
    Reimbursement: details only (the customer pays the whole bill)."""
    __tablename__ = "insurance_claims"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(40), unique=True, index=True)
    invoice_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True, index=True)
    mode: Mapped[str] = mapped_column(String(16))  # cashless | reimbursement
    insurer_name: Mapped[str] = mapped_column(String(120))
    policy_number: Mapped[str] = mapped_column(String(80), default="")
    claim_number: Mapped[str] = mapped_column(String(80), default="")
    surveyor_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    approved_amount: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    insurer_paid: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    customer_refund_due: Mapped[int] = mapped_column(Integer, default=0, server_default="0")
    status: Mapped[str] = mapped_column(String(16), default="open", index=True)  # open|approved|settled|closed_short
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    created_by_name: Mapped[str] = mapped_column(String(120), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, onupdate=utcnow)


class DueReminder(Base):
    """One reminder about one bill: WhatsApp (marked sent by staff) or email (sent by the daily job)."""
    __tablename__ = "due_reminders"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    invoice_id: Mapped[str] = mapped_column(ForeignKey("invoices.id", ondelete="CASCADE"), index=True)
    customer_key: Mapped[str] = mapped_column(String(190), index=True)
    channel: Mapped[str] = mapped_column(String(16))  # whatsapp | email
    stage: Mapped[str] = mapped_column(String(16))  # due_tomorrow | due_today | overdue | final
    sent_by_name: Mapped[str] = mapped_column(String(120))  # staff name, or "system"
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)


# ---------------------------------------------------------------- inventory
class InventoryPart(Base):
    __tablename__ = "inventory_parts"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(200))
    part_number: Mapped[str] = mapped_column(String(80), index=True)
    brand: Mapped[str] = mapped_column(String(80), default="")
    category: Mapped[str] = mapped_column(String(80), default="")
    compatible_vehicles: Mapped[list] = mapped_column(JSON, default=list)
    supplier: Mapped[str] = mapped_column(String(120), default="")
    purchase_price: Mapped[int] = mapped_column(Integer, default=0)
    selling_price: Mapped[int] = mapped_column(Integer, default=0)
    gst: Mapped[int] = mapped_column(Integer, default=18)
    stock_quantity: Mapped[int] = mapped_column(Integer, default=0)
    reserved_quantity: Mapped[int] = mapped_column(Integer, default=0)
    min_stock: Mapped[int] = mapped_column(Integer, default=0)
    warehouse_location: Mapped[str] = mapped_column(String(64), default="")
    created_at: Mapped[str] = mapped_column(String(40), default="")


class PartRequest(Base):
    __tablename__ = "part_requests"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    job_card_id: Mapped[str] = mapped_column(String(64), index=True)
    technician_id: Mapped[str] = mapped_column(String(64))
    technician_name: Mapped[str] = mapped_column(String(160))
    part_id: Mapped[str] = mapped_column(String(64))
    part_name: Mapped[str] = mapped_column(String(200))
    part_number: Mapped[str] = mapped_column(String(80))
    quantity: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(16), default="REQUESTED", index=True)
    requested_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow)
    resolved_at: Mapped[Optional[datetime]] = mapped_column(DateTime, nullable=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


# ---------------------------------------------------------------- misc
class PickupDropRequest(Base):
    __tablename__ = "pickup_drop_requests"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    booking_id: Mapped[str] = mapped_column(String(40), index=True)
    customer_name: Mapped[str] = mapped_column(String(120))
    customer_phone: Mapped[str] = mapped_column(String(32))
    vehicle_info: Mapped[str] = mapped_column(String(255), default="")
    pickup_address: Mapped[str] = mapped_column(Text, default="")
    drop_address: Mapped[str] = mapped_column(Text, default="")
    # The driver's account when picked from the team; name/phone stay as a snapshot (and for outside drivers).
    driver_user_id: Mapped[Optional[str]] = mapped_column(ForeignKey("users.id", ondelete="SET NULL"), nullable=True, index=True)
    driver_name: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    driver_phone: Mapped[Optional[str]] = mapped_column(String(32), nullable=True)
    date: Mapped[str] = mapped_column(String(20), default="")
    time: Mapped[str] = mapped_column(String(32), default="")
    status: Mapped[str] = mapped_column(String(24), default="REQUESTED", index=True)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(190), index=True)  # user id (emails are resolved to ids on write)
    title: Mapped[str] = mapped_column(String(200))
    message: Mapped[str] = mapped_column(Text)
    type: Mapped[str] = mapped_column(String(16), default="info")
    read: Mapped[bool] = mapped_column(Boolean, default=False)
    link: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)


class AuditLog(Base):
    __tablename__ = "audit_logs"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[str] = mapped_column(String(64), default="system")
    user_name: Mapped[str] = mapped_column(String(160), default="System")
    user_role: Mapped[str] = mapped_column(String(20), default="admin")
    action: Mapped[str] = mapped_column(String(64), index=True)
    entity: Mapped[str] = mapped_column(String(64), default="")
    entity_id: Mapped[str] = mapped_column(String(64), default="")
    timestamp: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
    previous_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    new_value: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    details: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


class ServiceHistory(Base):
    __tablename__ = "service_history"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    vehicle_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)
    vehicle_reg: Mapped[str] = mapped_column(String(32), index=True)
    vehicle_name: Mapped[str] = mapped_column(String(200), default="")
    customer_name: Mapped[str] = mapped_column(String(120), default="")
    customer_email: Mapped[str] = mapped_column(String(190), index=True, default="")
    date: Mapped[str] = mapped_column(String(20), default="")
    odometer: Mapped[int] = mapped_column(Integer, default=0)
    service_type: Mapped[str] = mapped_column(String(200), default="")
    parts_used: Mapped[list] = mapped_column(JSON, default=list)
    parts_cost: Mapped[int] = mapped_column(Integer, default=0)
    labour_cost: Mapped[int] = mapped_column(Integer, default=0)
    total_cost: Mapped[int] = mapped_column(Integer, default=0)
    technician_name: Mapped[str] = mapped_column(String(160), default="")
    job_card_number: Mapped[str] = mapped_column(String(40), default="")
    invoice_number: Mapped[str] = mapped_column(String(64), default="")
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)


# ---------------------------------------------------------------- website enquiries
class ContactMessage(Base):
    """A message sent from the website's contact form."""

    __tablename__ = "contact_messages"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str] = mapped_column(String(32))
    email: Mapped[str] = mapped_column(String(190), default="")
    message: Mapped[str] = mapped_column(Text)
    status: Mapped[str] = mapped_column(String(16), default="new", index=True)  # new | contacted | closed
    user_id: Mapped[Optional[str]] = mapped_column(String(64), nullable=True)  # set when a signed-in customer sends it
    created_at: Mapped[datetime] = mapped_column(DateTime, default=utcnow, index=True)
