"""Bookings, slot capacity and check-in (port of frontend/src/services/bookingService.ts)."""
from datetime import timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Addon, Booking, ServiceBay, Technician, User, utcnow
from . import jobcards
from .common import ServiceError, ist_now, log_action, notify_user
from .pricing import calculate_pricing, get_service
from .state_machine import TERMINAL, can_transition, normalize_status

DEFAULT_BAY_NAMES = [f"Bay {i:02d}" for i in range(1, 7)]
ACTIVE_EXCLUDED = ("COMPLETED", "CANCELLED", "completed", "cancelled")
# An identical booking sent again within this window is a double-submit (double click, network retry):
# return the first booking instead of creating another.
DUPLICATE_WINDOW = timedelta(minutes=2)


def get_booking(db: Session, booking_id: str) -> Booking:
    booking = db.scalar(select(Booking).where(func.lower(Booking.id) == booking_id.lower()))
    if booking is None:
        raise ServiceError("Booking not found", 404)
    return booking


def bay_capacity(db: Session, service_date: str, time_slot: str) -> dict:
    bays = list(db.scalars(select(ServiceBay).where(ServiceBay.active.is_(True)).order_by(ServiceBay.name)))
    all_names = [b.name for b in bays] or DEFAULT_BAY_NAMES
    total = len(all_names)

    slot_bookings = list(db.scalars(
        select(Booking).where(
            Booking.service_date == service_date,
            Booking.service_time == time_slot,
            Booking.status.not_in(ACTIVE_EXCLUDED),
        )
    ))
    booked_names = {b.bay_number for b in slot_bookings if b.bay_number}
    available_names = [n for n in all_names if n not in booked_names]
    available = max(0, total - len(slot_bookings))
    return {
        "totalBays": total,
        "bookedCount": len(slot_bookings),
        "availableCount": available,
        "isFull": available == 0,
        "availableBayNames": available_names,
    }


def next_booking_id(db: Session) -> str:
    year = ist_now().year
    prefix = f"TORQX-{year}-"
    highest = 0
    for existing in db.scalars(select(Booking.id).where(Booking.id.like(f"{prefix}%"))):
        suffix = existing[len(prefix):]
        if suffix.isdigit():
            highest = max(highest, int(suffix))
    return f"{prefix}{highest + 1:05d}"


def create_booking(db: Session, payload, user: User | None) -> Booking:
    # Serialise concurrent bookings: lock bay rows so two requests can't take the last slot.
    db.execute(select(ServiceBay.id).with_for_update()).all()

    email = (payload.customer_email or (user.email if user else f"{payload.customer_name.lower().replace(' ', '.')}@guest.torqx.local")).lower()
    reg = payload.vehicle_reg_number or None
    duplicate = db.scalar(
        select(Booking)
        .where(
            Booking.customer_email == email,
            Booking.customer_phone == payload.customer_phone,
            Booking.vehicle_brand == payload.vehicle_brand,
            Booking.vehicle_model == payload.vehicle_model,
            (Booking.vehicle_reg_number == reg) if reg else Booking.vehicle_reg_number.is_(None),
            Booking.service_id == payload.service_id,
            Booking.service_date == payload.service_date,
            Booking.service_time == payload.service_time,
            Booking.status.notin_(("CANCELLED", "cancelled")),
            Booking.created_at >= utcnow() - DUPLICATE_WINDOW,
        )
        .order_by(Booking.created_at)
        .limit(1)
    )
    if duplicate is not None:
        return duplicate

    capacity = bay_capacity(db, payload.service_date, payload.service_time)
    if capacity["isFull"]:
        raise ServiceError(
            f"Workshop bay capacity reached for {payload.service_date} at {payload.service_time}. Please select another time slot.", 409
        )

    service = get_service(db, payload.service_id)
    if not service.active:
        raise ServiceError(f"{service.title} is not offered right now. Please choose another service.")
    if payload.addon_ids:
        hidden = db.scalars(select(Addon).where(Addon.id.in_(payload.addon_ids), Addon.active.is_(False))).all()
        if hidden:
            raise ServiceError(f"The add-on {hidden[0].title} is not offered right now. Please remove it.")
    price = calculate_pricing(
        db,
        service_id=payload.service_id,
        brand_name=payload.vehicle_brand,
        model_name=payload.vehicle_model,
        variant_name=payload.vehicle_variant or "Standard",
        addon_ids=payload.addon_ids,
        pickup_drop=payload.pickup_drop,
        coupon_code=payload.coupon_code,
    )

    bay = capacity["availableBayNames"][0] if capacity["availableBayNames"] else "Bay 01"
    booking = Booking(
        id=next_booking_id(db),
        user_id=user.id if user else None,
        customer_name=payload.customer_name,
        customer_phone=payload.customer_phone,
        customer_email=email,
        customer_address=payload.customer_address or (user.address if user else None) or "Pune, Maharashtra",
        vehicle_brand=payload.vehicle_brand,
        vehicle_model=payload.vehicle_model,
        vehicle_variant=payload.vehicle_variant or "Standard",
        vehicle_reg_number=reg,
        fuel_type=payload.fuel_type,
        service_id=service.id,
        service_name=service.title,
        addon_ids=payload.addon_ids,
        service_date=payload.service_date,
        service_time=payload.service_time,
        pickup_drop=payload.pickup_drop,
        pickup_address=payload.pickup_address,
        additional_notes=payload.additional_notes,
        status="BOOKING_CONFIRMED",
        bay_number=bay,
        price_breakdown=price,
        estimated_completion="Same Day by 6:00 PM",
    )
    db.add(booking)
    log_action(
        db, "customer", booking.customer_name, "CREATE_BOOKING",
        f"Booking #{booking.id} created for {booking.vehicle_brand} {booking.vehicle_model} on {booking.service_date} "
        f"({booking.service_time}). Reserved in {bay}.",
        user_id=user.id if user else "guest", entity="Booking", entity_id=booking.id,
    )
    notify_user(
        db, booking.user_id, "Booking Confirmed",
        f"Your booking #{booking.id} for {booking.vehicle_brand} {booking.vehicle_model} is confirmed on {booking.service_date}.",
        "success", f"/service/{booking.id}",
    )
    return booking


def _pick_technician(db: Session, preferred: str | None) -> Technician:
    if preferred:
        tech = db.get(Technician, preferred)
        if tech is None:
            raise ServiceError("Technician not found", 404)
        return tech
    tech = db.scalar(
        select(Technician).where(Technician.status != "off_duty").order_by(Technician.active_jobs, Technician.id)
    )
    if tech is None:
        raise ServiceError("No technician available for check-in", 409)
    return tech


def ensure_bay_in_use(db: Session, bay_name: str) -> None:
    """Refuse a bay the owner retired (names that match no bay row are left alone, as before)."""
    bay = db.scalar(select(ServiceBay).where(func.lower(ServiceBay.name) == bay_name.strip().lower()))
    if bay is not None and not bay.active:
        raise ServiceError(f"{bay.name} is retired. Pick another bay.", 400)


def check_in(db: Session, booking: Booking, technician_id: str | None, bay_number: str | None):
    """Vehicle Check-in Workflow: create the job card, occupy the bay, assign the lead technician."""
    if normalize_status(booking.status) != "BOOKING_CONFIRMED":
        raise ServiceError("Only a confirmed booking can be checked in", 409)
    tech = _pick_technician(db, technician_id or booking.technician_id)
    bay = bay_number or booking.bay_number or "Bay 01"
    ensure_bay_in_use(db, bay)
    jc = jobcards.create_from_booking(db, booking, tech.id, tech.name, bay)
    return booking, jc


def update_status_without_job_card(db: Session, booking: Booking, status: str, estimated_completion: str | None) -> Booking:
    new = normalize_status(status)
    if not can_transition(booking.status, new):
        raise ServiceError(f"Invalid transition: {normalize_status(booking.status)} -> {new}", 409)
    if new in TERMINAL and new == "COMPLETED":
        raise ServiceError("A booking can only be completed through a job card delivery", 409)
    if new == "WORK_IN_PROGRESS":
        from . import advances  # local: advances imports dues, which imports invoices
        advances.mark_work_started(db, booking)
    booking.status = new
    if estimated_completion:
        booking.estimated_completion = estimated_completion
    booking.updated_at = utcnow()
    return booking
