"""Pickup & drop: one status flow shared by the back office (any step forward) and drivers (their own steps only)."""
from sqlalchemy.orm import Session

from ..models import Booking, PickupDropRequest, User
from . import dues, invoices
from .common import ServiceError, log_action, notify_user

PICKUP_FLOW = ["REQUESTED", "DRIVER_ASSIGNED", "DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP", "READY_FOR_DROP", "DELIVERED"]

# Steps a driver records from the road. AT_WORKSHOP -> READY_FOR_DROP is the workshop's call (the car is done).
DRIVER_STEPS = {
    "DRIVER_ASSIGNED": "DRIVER_EN_ROUTE",
    "DRIVER_EN_ROUTE": "VEHICLE_PICKED_UP",
    "VEHICLE_PICKED_UP": "AT_WORKSHOP",
    "READY_FOR_DROP": "DELIVERED",
}

_CUSTOMER_MESSAGES = {
    "DRIVER_EN_ROUTE": "Our driver is on the way to pick up your car.",
    "VEHICLE_PICKED_UP": "Your car has been picked up and is heading to the workshop.",
    "AT_WORKSHOP": "Your car has reached the workshop.",
    "READY_FOR_DROP": "Your car is ready and will be dropped back soon.",
    "DELIVERED": "Your car has been delivered. Thank you!",
}


def driver_next_step(req: PickupDropRequest) -> str | None:
    return DRIVER_STEPS.get(req.status)


def advance(db: Session, req: PickupDropRequest, status: str, actor: User, notes: str | None = None) -> PickupDropRequest:
    """Move a request forward (never backwards); notifies the customer and writes the audit log."""
    if PICKUP_FLOW.index(status) < PICKUP_FLOW.index(req.status):
        raise ServiceError(f"Cannot move backwards from {req.status} to {status}", 409)
    if status not in ("REQUESTED", "DRIVER_ASSIGNED") and not req.driver_name:
        raise ServiceError("Assign a driver first", 409)
    if status == "DELIVERED" and req.status != "DELIVERED":
        # Same rule as the counter: the car goes back only when paid, covered by driver money, or credit approved.
        bill = invoices.find_for_booking(db, req.booking_id)
        dues.assert_covered(db, bill, missing_invoice="The bill for this car isn't made yet. Call the workshop.")
        dues.cancel_pending(db, bill)
    previous, req.status = req.status, status
    if notes:
        req.notes = notes
    booking = db.get(Booking, req.booking_id)
    if booking and previous != status:
        text = _CUSTOMER_MESSAGES.get(status, f"Your vehicle pickup/drop status is now {status.replace('_', ' ').title()}.")
        notify_user(db, booking.user_id or booking.customer_email, "Pickup & Drop Update", text, "info", f"/service/{booking.id}")
    log_action(db, actor.role, actor.name, "PICKUP_STATUS", f"{req.booking_id}: {previous} -> {status}" + (f" ({notes})" if notes else ""),
               user_id=actor.id, entity="PickupDropRequest", entity_id=req.id)
    return req
