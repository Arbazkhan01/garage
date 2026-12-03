"""Technicians, service bays and pickup & drop."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..access import forbid, owns_booking
from ..database import get_db
from ..deps import get_current_user, require_permission, require_technician_or
from ..models import Booking, PickupDropRequest, ServiceBay, Technician, User
from ..permissions import CUSTOMER, VIEW_PICKUPS, VIEW_WORKSHOP, has_permission
from ..schemas import AssignDriverIn, BayUpdateIn, PickupCreateIn, PickupStatusIn, TechnicianUpdateIn
from ..services.common import log_action, new_id, notify_user
from ..services.bookings import get_booking
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api", tags=["workshop"])

PICKUP_FLOW = ["REQUESTED", "DRIVER_ASSIGNED", "DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP", "READY_FOR_DROP", "DELIVERED"]


# ------------------------------------------------------------------ technicians & bays
@router.get("/technicians")
def list_technicians(staff: User = Depends(require_technician_or(*VIEW_WORKSHOP)), db: Session = Depends(get_db)):
    return serialize_many(db.scalars(select(Technician).order_by(Technician.id)))


@router.patch("/technicians/{tech_id}")
def update_technician(tech_id: str, body: TechnicianUpdateIn, admin: User = Depends(require_permission("workshop.manage")), db: Session = Depends(get_db)):
    tech = db.get(Technician, tech_id)
    if tech is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Technician not found")
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(tech, field, value)
    db.commit()
    return serialize(tech)


@router.get("/bays")
def list_bays(staff: User = Depends(require_technician_or(*VIEW_WORKSHOP)), db: Session = Depends(get_db)):
    return serialize_many(db.scalars(select(ServiceBay).order_by(ServiceBay.name)))


@router.patch("/bays/{bay_id}")
def update_bay(bay_id: str, body: BayUpdateIn, admin: User = Depends(require_permission("workshop.manage")), db: Session = Depends(get_db)):
    bay = db.get(ServiceBay, bay_id)
    if bay is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bay not found")
    if body.status == "empty" and bay.status == "occupied":
        raise HTTPException(status.HTTP_409_CONFLICT, "Bay is occupied by an active job; complete or cancel the job first")
    bay.status = body.status
    db.commit()
    return serialize(bay)


# ------------------------------------------------------------------ pickup & drop
def _get_request(db: Session, ref: str) -> PickupDropRequest:
    req = db.get(PickupDropRequest, ref) or db.scalar(select(PickupDropRequest).where(PickupDropRequest.booking_id == ref))
    if req is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Pickup/drop request not found")
    return req


@router.get("/pickup-drop")
def list_pickup_requests(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = select(PickupDropRequest).order_by(PickupDropRequest.date.desc(), PickupDropRequest.time)
    if user.role == CUSTOMER:
        ids = select(Booking.id).where((Booking.user_id == user.id) | (Booking.customer_email == user.email.lower()))
        q = q.where(PickupDropRequest.booking_id.in_(ids))
    elif not has_permission(user, *VIEW_PICKUPS):
        raise forbid()
    return serialize_many(db.scalars(q))


@router.get("/pickup-drop/{ref}")
def get_pickup_request(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    req = _get_request(db, ref)
    if not (has_permission(user, *VIEW_PICKUPS) or (user.role == CUSTOMER and owns_booking(user, get_booking(db, req.booking_id)))):
        raise forbid()
    return serialize(req)


@router.post("/pickup-drop", status_code=status.HTTP_201_CREATED)
def create_pickup_request(body: PickupCreateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = get_booking(db, body.booking_id)
    if not (has_permission(user, "pickup.manage") or (user.role == CUSTOMER and owns_booking(user, booking))):
        raise forbid()
    if db.scalar(select(PickupDropRequest.id).where(PickupDropRequest.booking_id == booking.id)):
        raise HTTPException(status.HTTP_409_CONFLICT, "A pickup/drop request already exists for this booking")
    req = PickupDropRequest(
        id=new_id("PD"),
        booking_id=booking.id,
        customer_name=booking.customer_name,
        customer_phone=booking.customer_phone,
        vehicle_info=f"{booking.vehicle_brand} {booking.vehicle_model} ({booking.vehicle_reg_number or 'N/A'})",
        pickup_address=body.pickup_address,
        drop_address=body.drop_address,
        date=body.date,
        time=body.time,
        status="REQUESTED",
        notes=body.notes,
    )
    db.add(req)
    db.commit()
    return serialize(req)


@router.post("/pickup-drop/{ref}/assign-driver")
def assign_driver(ref: str, body: AssignDriverIn, admin: User = Depends(require_permission("pickup.manage")), db: Session = Depends(get_db)):
    req = _get_request(db, ref)
    if req.status == "DELIVERED":
        raise HTTPException(status.HTTP_409_CONFLICT, "Request is already delivered")
    req.driver_name, req.driver_phone = body.driver_name, body.driver_phone
    if req.status == "REQUESTED":
        req.status = "DRIVER_ASSIGNED"
    booking = db.get(Booking, req.booking_id)
    if booking:
        booking.driver_name = body.driver_name
        notify_user(db, booking.user_id, "Driver Assigned",
                    f"{body.driver_name} ({body.driver_phone}) will handle your vehicle pickup/drop.", "info", f"/service/{booking.id}")
    log_action(db, admin.role, admin.name, "ASSIGN_DRIVER", f"Driver {body.driver_name} assigned to {req.booking_id}.", user_id=admin.id, entity="PickupDropRequest", entity_id=req.id)
    db.commit()
    return serialize(req)


@router.post("/pickup-drop/{ref}/status")
def update_pickup_status(ref: str, body: PickupStatusIn, admin: User = Depends(require_permission("pickup.manage")), db: Session = Depends(get_db)):
    req = _get_request(db, ref)
    if PICKUP_FLOW.index(body.status) < PICKUP_FLOW.index(req.status):
        raise HTTPException(status.HTTP_409_CONFLICT, f"Cannot move backwards from {req.status} to {body.status}")
    if body.status != "REQUESTED" and body.status != "DRIVER_ASSIGNED" and not req.driver_name:
        raise HTTPException(status.HTTP_409_CONFLICT, "Assign a driver first")
    req.status = body.status
    if body.notes:
        req.notes = body.notes
    booking = db.get(Booking, req.booking_id)
    if booking:
        notify_user(db, booking.user_id, "Pickup & Drop Update",
                    f"Your vehicle pickup/drop status is now {body.status.replace('_', ' ').title()}.", "info", f"/service/{booking.id}")
    db.commit()
    return serialize(req)
