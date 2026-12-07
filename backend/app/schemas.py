"""Request bodies. All use camelCase JSON to match the frontend types (snake_case also accepted)."""
import re
from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from .utils import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


FuelType = Literal["Petrol", "Diesel", "Hybrid", "Electric", "CNG"]
PickupDropMode = Literal["garage_drop", "pickup_only", "pickup_and_drop"]
PaymentMethod = Literal["UPI", "Card", "Net Banking", "Razorpay", "Cash at Counter"]
QCResult = Literal["PASS", "FAIL", "NOT_CHECKED"]


# ------------------------------------------------------------------ auth
class LoginIn(CamelModel):
    identifier: str = Field(description="Email or phone number")
    password: str


class RegisterIn(CamelModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=190, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    phone: str = Field(min_length=7, max_length=32)
    password: str = Field(min_length=6, max_length=72)
    address: Optional[str] = None


class ProfileUpdateIn(CamelModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=7, max_length=32)
    address: Optional[str] = None
    avatar: Optional[str] = None


class ChangePasswordIn(CamelModel):
    current_password: str
    new_password: str = Field(min_length=6, max_length=72)


# ------------------------------------------------------------------ staff accounts (owner only)
StaffRole = Literal["admin", "staff", "technician", "driver"]
StaffPassword = Field(min_length=8, max_length=72, description="Temporary password; the user must change it on first login")


def _check_permission_keys(keys: list[str]) -> list[str]:
    from .permissions import clean_permissions  # local import: permissions imports models

    return clean_permissions(keys)


class StaffCreateIn(CamelModel):
    name: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=190, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    phone: str = Field(min_length=7, max_length=32)
    role: StaffRole
    permissions: list[str] = Field(default_factory=list, description="Only used for role 'staff'")
    password: str = StaffPassword
    specialization: Optional[str] = Field(default=None, max_length=255, description="Technicians only")
    experience_years: Optional[int] = Field(default=None, ge=0, le=60, description="Technicians only")

    @field_validator("permissions")
    @classmethod
    def _valid(cls, v: list[str]) -> list[str]:
        return _check_permission_keys(v)


class StaffUpdateIn(CamelModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=7, max_length=32)
    role: Optional[StaffRole] = None
    permissions: Optional[list[str]] = None
    is_active: Optional[bool] = None

    @field_validator("permissions")
    @classmethod
    def _valid(cls, v: Optional[list[str]]) -> Optional[list[str]]:
        return None if v is None else _check_permission_keys(v)


class StaffPasswordIn(CamelModel):
    password: str = StaffPassword


class ForgotPasswordIn(CamelModel):
    identifier: str


class VerifyResetCodeIn(CamelModel):
    challenge: str = Field(max_length=2000)
    code: str = Field(pattern=r"^\s*\d{6}\s*$")


class ResetPasswordIn(CamelModel):
    token: str
    new_password: str = Field(min_length=6, max_length=72)


# ------------------------------------------------------------------ pricing
class PricingQuoteIn(CamelModel):
    brand_name: Optional[str] = None
    model_name: Optional[str] = None
    variant_name: Optional[str] = None
    service_id: str
    addon_ids: list[str] = []
    pickup_drop: PickupDropMode = "garage_drop"
    coupon_code: Optional[str] = None


MAX_PRICE = 10_000_000  # ₹1 crore: anything above is a typo


class SegmentPricesIn(CamelModel):
    """Prices for the three car segments, whole rupees."""
    economy: int = Field(ge=0, le=MAX_PRICE)
    premium: int = Field(ge=0, le=MAX_PRICE)
    luxury: int = Field(ge=0, le=MAX_PRICE)


# ------------------------------------------------------------------ catalogue management (catalog.manage)
VehicleCategory = Literal["economy", "premium", "luxury"]
ServiceCategory = Literal["mechanical", "diagnostics", "detailing"]
AddonCategory = Literal["engine", "climate", "wheels", "cleaning", "safety", "convenience"]
def _strip_name(v: str) -> str:
    v = (v or "").strip()
    if not v:
        raise ValueError("Name can't be empty")
    return v


def _unique(names: list[str], what: str) -> None:
    seen: set[str] = set()
    for n in names:
        if n.lower() in seen:
            raise ValueError(f"Two {what} are called '{n}'")
        seen.add(n.lower())


class VariantIn(CamelModel):
    name: str = Field(min_length=1, max_length=80)
    fuel_types: list[FuelType] = Field(min_length=1)
    engine_size: Optional[str] = Field(default=None, max_length=40)
    multiplier: float = Field(default=1.0, ge=0.5, le=10.0)
    hidden: bool = False

    _name = field_validator("name")(_strip_name)


class ModelIn(CamelModel):
    name: str = Field(min_length=1, max_length=80)
    category: VehicleCategory
    image: Optional[str] = Field(default=None, max_length=500)
    variants: list[VariantIn] = Field(min_length=1)
    hidden: bool = False

    _name = field_validator("name")(_strip_name)

    @model_validator(mode="after")
    def _variants_unique(self):
        _unique([v.name for v in self.variants], f"variants of {self.name}")
        return self


class BrandUpdateIn(CamelModel):
    country: str = Field(default="", max_length=64)
    category: VehicleCategory
    logo: Optional[str] = Field(default=None, max_length=500)
    models: list[ModelIn] = []
    active: bool = True

    @model_validator(mode="after")
    def _models_unique(self):
        _unique([m.name for m in self.models], "models")
        return self


class BrandIn(BrandUpdateIn):
    name: str = Field(min_length=1, max_length=80)

    _name = field_validator("name")(_strip_name)


class CatalogServiceUpdateIn(CamelModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    category: Optional[ServiceCategory] = None
    short_desc: Optional[str] = Field(default=None, max_length=500)
    detailed_desc: Optional[str] = Field(default=None, max_length=5000)
    duration: Optional[str] = Field(default=None, max_length=64)
    icon_name: Optional[str] = Field(default=None, max_length=64)
    image: Optional[str] = Field(default=None, max_length=500)
    features: Optional[list[str]] = Field(default=None, max_length=20)
    is_inspection_dependent: Optional[bool] = None
    active: Optional[bool] = None


class CatalogServiceIn(CamelModel):
    title: str = Field(min_length=2, max_length=160)
    category: ServiceCategory
    short_desc: str = Field(default="", max_length=500)
    detailed_desc: str = Field(default="", max_length=5000)
    duration: str = Field(default="", max_length=64)
    icon_name: str = Field(default="Wrench", max_length=64)
    image: str = Field(default="", max_length=500)
    features: list[str] = Field(default=[], max_length=20)
    is_inspection_dependent: bool = False
    base_price_economy: int = Field(default=0, ge=0, le=MAX_PRICE)
    base_price_premium: int = Field(default=0, ge=0, le=MAX_PRICE)
    base_price_luxury: int = Field(default=0, ge=0, le=MAX_PRICE)
    active: bool = True


class AddonUpdateIn(CamelModel):
    title: Optional[str] = Field(default=None, min_length=2, max_length=160)
    description: Optional[str] = Field(default=None, max_length=1000)
    category: Optional[AddonCategory] = None
    duration: Optional[str] = Field(default=None, max_length=64)
    active: Optional[bool] = None


class AddonIn(CamelModel):
    title: str = Field(min_length=2, max_length=160)
    description: str = Field(default="", max_length=1000)
    category: AddonCategory
    duration: Optional[str] = Field(default=None, max_length=64)
    price_economy: int = Field(default=0, ge=0, le=MAX_PRICE)
    price_premium: int = Field(default=0, ge=0, le=MAX_PRICE)
    price_luxury: int = Field(default=0, ge=0, le=MAX_PRICE)
    active: bool = True


class PickupDropPricesIn(CamelModel):
    """Garage drop-off is always free; only the two pickup options have a price."""
    pickup_only: int = Field(ge=0, le=100_000)
    pickup_and_drop: int = Field(ge=0, le=100_000)


class CouponValidateIn(CamelModel):
    code: str
    subtotal: float


class CouponIn(CamelModel):
    code: str = Field(min_length=2, max_length=40)
    description: str = ""
    discount_type: Literal["percentage", "flat"]
    value: float = Field(gt=0)
    min_order: int = 0
    max_discount: Optional[int] = None
    valid_until: str = ""
    applicable_services: Optional[list[str]] = None
    active: bool = True


# ------------------------------------------------------------------ vehicles
class VehicleIn(CamelModel):
    reg_number: str = Field(min_length=3, max_length=32)
    brand: str
    model: str
    variant: str = ""
    year: int = Field(ge=1950, le=2100)
    fuel_type: FuelType = "Petrol"
    current_km: int = Field(default=0, ge=0)
    vin: Optional[str] = None
    last_service_date: Optional[str] = None
    next_service_due_km: Optional[int] = None
    next_service_due_date: Optional[str] = None
    insurance_expiry: Optional[str] = None
    puc_expiry: Optional[str] = None


# ------------------------------------------------------------------ bookings
class BookingCreateIn(CamelModel):
    customer_name: str = Field(min_length=2, max_length=120)
    customer_phone: str = Field(min_length=7, max_length=32)
    customer_email: Optional[str] = None
    customer_address: Optional[str] = None
    vehicle_brand: str
    vehicle_model: str
    vehicle_variant: Optional[str] = None
    vehicle_reg_number: Optional[str] = None
    fuel_type: FuelType = "Petrol"
    service_id: str
    addon_ids: list[str] = []
    service_date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    service_time: str
    pickup_drop: PickupDropMode = "garage_drop"
    pickup_address: Optional[str] = None
    additional_notes: Optional[str] = None
    coupon_code: Optional[str] = None


class StatusUpdateIn(CamelModel):
    status: str
    note: Optional[str] = None
    estimated_completion: Optional[str] = None


class AssignIn(CamelModel):
    technician_id: Optional[str] = None
    bay_number: Optional[str] = None


class CheckInIn(CamelModel):
    technician_id: Optional[str] = None
    bay_number: Optional[str] = None


class CancelIn(CamelModel):
    reason: Optional[str] = None


class InspectionIn(CamelModel):
    technician_id: str = ""
    technician_name: str = ""
    vehicle_reg: str = ""
    vehicle_name: str = ""
    odometer: int = 0
    date: Optional[str] = None
    categories: dict[str, Any]
    overall_health_score: int = Field(default=0, ge=0, le=100)
    technician_notes: str = ""
    recommendations: list[str] = []


class QuotationItemIn(CamelModel):
    id: Optional[str] = None
    name: str
    type: Literal["parts", "labour", "addon"]
    cost: int = Field(ge=0)


class QuotationIn(CamelModel):
    items: list[QuotationItemIn] = Field(min_length=1)
    customer_notes: Optional[str] = None


class QuotationRespondIn(CamelModel):
    status: Literal["approved", "rejected", "changes_requested"]
    customer_notes: Optional[str] = None


# ------------------------------------------------------------------ job cards
class JobStatusIn(CamelModel):
    status: str
    note: Optional[str] = None


class JobPartIn(CamelModel):
    inventory_part_id: str
    quantity: int = Field(gt=0)
    unit_price: Optional[int] = Field(default=None, ge=0, description="Defaults to the inventory selling price")


class JobLabourIn(CamelModel):
    description: str
    hours: float = Field(gt=0)
    rate_per_hour: int = Field(default=950, ge=0)


class AdditionalWorkIn(CamelModel):
    description: str
    parts_cost: int = Field(default=0, ge=0)
    labour_cost: int = Field(default=0, ge=0)


class AdditionalWorkRespondIn(CamelModel):
    decision: Literal["approved", "rejected"]


class DiagnosisIn(CamelModel):
    diagnosis: str
    notes: Optional[str] = None


class PhotoIn(CamelModel):
    url: str = Field(min_length=5, max_length=500)


class QualityCheckIn(CamelModel):
    inspector_name: str
    items: dict[str, QCResult]
    notes: Optional[str] = None


class DeliverPaymentIn(CamelModel):
    """Money received at handover (0 = nothing)."""
    method: PaymentMethod
    amount: int = Field(ge=0)
    transaction_id: Optional[str] = Field(default=None, max_length=80)


class DeliverIn(CamelModel):
    delivery_type: Literal["workshop_pickup", "doorstep_delivery"] = "workshop_pickup"
    driver_name: Optional[str] = None
    payment: Optional[DeliverPaymentIn] = None
    # Owner only: approve credit for whatever is still owed, in the same step.
    approve_due: Optional["DueRequestIn"] = None


class CompleteIn(CamelModel):
    notes: Optional[str] = None


# ------------------------------------------------------------------ invoices
class PayInvoiceIn(CamelModel):
    method: PaymentMethod
    amount: Optional[int] = Field(default=None, gt=0)
    transaction_id: Optional[str] = None


class UpiClaimIn(CamelModel):
    """The customer paid by UPI and types the 12-digit UTR / reference number from their UPI app."""
    utr: str
    amount: Optional[int] = Field(default=None, gt=0)

    @field_validator("utr")
    @classmethod
    def _twelve_digits(cls, v: str) -> str:
        digits = re.sub(r"[\s-]", "", v or "")
        if not re.fullmatch(r"\d{12}", digits):
            raise ValueError("The UPI reference (UTR) is the 12-digit number shown in your UPI app")
        return digits


class RejectPaymentIn(CamelModel):
    reason: str = Field(min_length=1, max_length=300)


class RazorpayVerifyIn(CamelModel):
    order_id: str = Field(min_length=1, max_length=64)
    payment_id: str = Field(min_length=1, max_length=64)
    signature: str = Field(min_length=1, max_length=128)


# ------------------------------------------------------------------ inventory
class PartCreateIn(CamelModel):
    name: str
    part_number: str
    brand: str = ""
    category: str = ""
    compatible_vehicles: list[str] = []
    supplier: str = ""
    purchase_price: int = Field(ge=0)
    selling_price: int = Field(ge=0)
    gst: int = 18
    stock_quantity: int = Field(default=0, ge=0)
    min_stock: int = Field(default=0, ge=0)
    warehouse_location: str = ""


class StockAdjustIn(CamelModel):
    new_quantity: int = Field(ge=0)
    reason: Optional[str] = None


class PartRequestIn(CamelModel):
    job_card_id: str
    part_id: str
    quantity: int = Field(gt=0)
    notes: Optional[str] = None


# ------------------------------------------------------------------ pickup & drop
class PickupCreateIn(CamelModel):
    booking_id: str
    pickup_address: str
    drop_address: str
    date: str
    time: str
    notes: Optional[str] = None


class AssignDriverIn(CamelModel):
    """Either a driver account from the team (driverUserId), or an outside driver typed in by name and phone."""
    driver_user_id: Optional[str] = None
    driver_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    driver_phone: Optional[str] = Field(default=None, min_length=7, max_length=32)

    @model_validator(mode="after")
    def _one_way(self):
        if not self.driver_user_id and not (self.driver_name and self.driver_phone):
            raise ValueError("Pick a driver from the team, or give an outside driver's name and phone")
        return self


class DriverAdvanceIn(CamelModel):
    status: Literal["DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP", "READY_FOR_DROP", "DELIVERED"]
    note: Optional[str] = Field(default=None, max_length=500)


class DueRequestIn(CamelModel):
    """Credit request: why the customer can't pay now and when they promise to."""
    reason: str = Field(max_length=300)
    promise_date: str

    @field_validator("reason")
    @classmethod
    def _reason(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Write why the customer can't pay now")
        return v.strip()

    @field_validator("promise_date")
    @classmethod
    def _promise(cls, v: str) -> str:
        from datetime import date as _date

        from .services import common  # IST date: the server may run in UTC
        try:
            day = _date.fromisoformat(v)
        except ValueError:
            raise ValueError("Use a date like 2026-12-15") from None
        if day < common.ist_today():
            raise ValueError("The promise date can't be in the past")
        return day.isoformat()


class DueDecisionIn(CamelModel):
    note: Optional[str] = Field(default=None, max_length=300)


class DueRejectIn(CamelModel):
    reason: str = Field(min_length=1, max_length=300)


class AdvanceOverrideIn(CamelModel):
    """Owner: start work without the required advance."""
    reason: str = Field(min_length=1, max_length=300)

    @field_validator("reason")
    @classmethod
    def _reason(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Write why work may start without the advance")
        return v.strip()


class AdvanceRulesIn(CamelModel):
    enabled: bool = True
    quote_threshold: int = Field(ge=0, le=10_000_000)
    percent: int = Field(ge=0, le=100)


class InsuranceClaimIn(CamelModel):
    """Insurance claim on a booking. Cashless: `approved_amount` is what the insurer pays the garage."""
    mode: Literal["cashless", "reimbursement"]
    insurer_name: str = Field(min_length=1, max_length=120)
    policy_number: str = Field(default="", max_length=80)
    claim_number: str = Field(default="", max_length=80)
    surveyor_name: Optional[str] = Field(default=None, max_length=120)
    approved_amount: Optional[int] = Field(default=None, ge=0, le=10_000_000)
    notes: Optional[str] = Field(default=None, max_length=1000)


class InsurerPaymentIn(CamelModel):
    amount: int = Field(gt=0)
    reference: Optional[str] = Field(default=None, max_length=80)
    request_id: Optional[str] = Field(default=None, max_length=80)


class InsuranceShortIn(CamelModel):
    action: Literal["customer_pays", "waive"]
    reason: str = Field(min_length=1, max_length=300)


class ReminderSentIn(CamelModel):
    """Staff sent the WhatsApp reminder to this customer."""
    customer_key: str = Field(min_length=1, max_length=190)
    stage: Literal["due_tomorrow", "due_today", "overdue", "final"]


# ------------------------------------------------------------------ website content (content.manage)
class SiteOfferIn(CamelModel):
    enabled: bool = True
    badge: str = Field(min_length=1, max_length=40)
    title: str = Field(min_length=2, max_length=120)
    text: str = Field(default="", max_length=400)


class StatIn(CamelModel):
    value: int = Field(ge=0, le=10_000_000)
    suffix: str = Field(default="", max_length=8)
    label: str = Field(min_length=1, max_length=40)
    sublabel: str = Field(default="", max_length=80)


class SiteStatsIn(CamelModel):
    items: list[StatIn] = Field(min_length=1, max_length=6)


class TeamMemberIn(CamelModel):
    name: str = Field(min_length=1, max_length=80)
    role: str = Field(min_length=1, max_length=80)
    years_experience: Optional[int] = Field(default=None, ge=0, le=60)
    note: Optional[str] = Field(default=None, max_length=120)


class SiteTeamIn(CamelModel):
    members: list[TeamMemberIn] = Field(default=[], max_length=24)


class VoidInvoiceIn(CamelModel):
    reason: str = Field(min_length=5, max_length=300)


class RefundIn(CamelModel):
    amount: int = Field(gt=0, le=10_000_000)
    method: Literal["Cash at Counter", "UPI", "Bank transfer", "Card"]
    reference: Optional[str] = Field(default=None, max_length=80)
    note: Optional[str] = Field(default=None, max_length=300)


class DiscountIn(CamelModel):
    """Counter discount on an unpaid bill, in rupees before GST. 0 takes it off."""
    amount: int = Field(ge=0, le=10_000_000)
    reason: str = Field(min_length=2, max_length=300)


class DiscountRulesIn(CamelModel):
    staff_max_percent: int = Field(ge=0, le=100)


GSTIN_PATTERN = r"[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]"


class BillShowBill(CamelModel):
    qty_rate: bool = True
    payments: bool = True
    upi: bool = True
    warranty: bool = True
    signature: bool = True


class BillShowJobCard(CamelModel):
    complaint: bool = True
    findings: bool = True
    estimate: bool = True
    signatures: bool = True


class BillShowQuotation(CamelModel):
    type_column: bool = True
    notes: bool = True
    how_to_approve: bool = True
    estimate_note: bool = True
    signature: bool = True


class BillShowIn(CamelModel):
    """Which parts each printed document shows (all on unless the owner turns them off)."""
    bill: BillShowBill = Field(default_factory=BillShowBill)
    job_card: BillShowJobCard = Field(default_factory=BillShowJobCard)
    quotation: BillShowQuotation = Field(default_factory=BillShowQuotation)


class BillImageIn(CamelModel):
    """The company's signature or stamp as a data URL (PNG or JPEG, up to 500 KB)."""
    image: str = Field(min_length=1, max_length=700_000)


class BillSettingsIn(CamelModel):
    """The bill's letterhead, footer and GSTIN (bills.setup). Empty fields fall back to the garage details."""
    business_name: str = Field(min_length=1, max_length=120)
    tagline: str = Field(default="", max_length=160)
    address: str = Field(default="", max_length=400)
    phone: str = Field(default="", max_length=40)
    email: str = Field(default="", max_length=190)
    website: str = Field(default="", max_length=190)
    gstin: str = Field(default="", max_length=20)
    footer_lines: list[str] = Field(default=[], max_length=6)
    signature_text: str = Field(default="", max_length=120)
    show: BillShowIn = Field(default_factory=BillShowIn)

    @field_validator("business_name", "tagline", "address", "phone", "email", "website", "signature_text")
    @classmethod
    def _strip(cls, v: str) -> str:
        return v.strip()

    @field_validator("gstin")
    @classmethod
    def _gstin(cls, v: str) -> str:
        v = v.strip().upper()
        if v and not re.fullmatch(GSTIN_PATTERN, v):
            raise ValueError("GSTIN must be 15 characters, e.g. 27ABCDE1234F1Z5")
        return v

    @field_validator("footer_lines")
    @classmethod
    def _footer(cls, v: list[str]) -> list[str]:
        lines = [line.strip() for line in v if line.strip()]
        if any(len(line) > 160 for line in lines):
            raise ValueError("Each footer line can be up to 160 characters")
        return lines


class WaiveIn(CamelModel):
    """Owner lets part of a bill's balance go (settlement)."""
    amount: int = Field(ge=1)
    reason: str = Field(min_length=1, max_length=300)
    request_id: Optional[str] = Field(default=None, max_length=80)

    @field_validator("reason")
    @classmethod
    def _reason(cls, v: str) -> str:
        if not v.strip():
            raise ValueError("Write why the money is waived")
        return v.strip()


class AdvanceIn(CamelModel):
    """Money taken at the counter before the bill is made."""
    method: PaymentMethod
    amount: int = Field(gt=0)
    transaction_id: Optional[str] = Field(default=None, max_length=80)


class DriverCollectIn(CamelModel):
    """Money a driver took from the customer at the drop. Pending until the office confirms it reached the garage."""
    method: Literal["Cash", "UPI"]
    amount: int = Field(gt=0)
    reference: Optional[str] = Field(default=None, max_length=40)  # UPI reference (UTR), if the driver noted it
    request_id: Optional[str] = Field(default=None, max_length=60)  # one per collect form: a retry is recorded once

    @field_validator("reference")
    @classmethod
    def _clean_reference(cls, v: Optional[str]) -> Optional[str]:
        v = re.sub(r"[\s-]", "", v or "")
        return v or None


class PickupStatusIn(CamelModel):
    status: Literal[
        "REQUESTED",
        "DRIVER_ASSIGNED",
        "DRIVER_EN_ROUTE",
        "VEHICLE_PICKED_UP",
        "AT_WORKSHOP",
        "READY_FOR_DROP",
        "DELIVERED",
    ]
    notes: Optional[str] = None


# ------------------------------------------------------------------ misc
class ReviewIn(CamelModel):
    name: str
    location: str = ""
    car_model: str = ""
    rating: int = Field(ge=1, le=5)
    quote: str = Field(min_length=5)
    service_type: str = ""


class TechnicianUpdateIn(CamelModel):
    status: Optional[Literal["available", "busy", "off_duty"]] = None
    phone: Optional[str] = None
    specialization: Optional[str] = None
    shift_start: Optional[str] = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")
    shift_end: Optional[str] = Field(default=None, pattern=r"^([01]\d|2[0-3]):[0-5]\d$")


class BayUpdateIn(CamelModel):
    status: Literal["empty", "occupied", "maintenance"]


BayType = Literal["Mechanical", "Diagnostics", "Detailing", "Wheel Bay", "Inspection Lift"]


class BayIn(CamelModel):
    name: str = Field(min_length=1, max_length=64)
    type: BayType = "Mechanical"

    @field_validator("name")
    @classmethod
    def _name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Name can't be empty")
        return v


class BayEditIn(CamelModel):
    name: Optional[str] = Field(default=None, min_length=1, max_length=64)
    type: Optional[BayType] = None

    @field_validator("name")
    @classmethod
    def _name(cls, v: Optional[str]) -> Optional[str]:
        if v is not None and not v.strip():
            raise ValueError("Name can't be empty")
        return v.strip() if v else v


# ------------------------------------------------------------------ contact form
ContactStatus = Literal["new", "contacted", "closed"]


class ContactIn(CamelModel):
    name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=7, max_length=32)
    email: str = Field(default="", max_length=190)
    message: str = Field(min_length=5, max_length=2000)
    # Honeypot: hidden on the page, so only bots fill it in. Filled -> accepted but silently dropped.
    website: str = Field(default="", max_length=500)

    @field_validator("name", "message")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if len(v) < 2:
            raise ValueError("is too short")
        return v

    @field_validator("phone")
    @classmethod
    def _phone(cls, v: str) -> str:
        v = v.strip()
        if not 10 <= sum(c.isdigit() for c in v) <= 15:
            raise ValueError("enter a valid phone number (10 to 15 digits)")
        return v

    @field_validator("email")
    @classmethod
    def _email(cls, v: str) -> str:
        v = v.strip()
        if v and ("@" not in v or "." not in v.split("@")[-1] or " " in v):
            raise ValueError("enter a valid email address or leave it empty")
        return v.lower()


class ContactStatusIn(CamelModel):
    status: ContactStatus


DeliverIn.model_rebuild()
