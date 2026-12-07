"""Technicians, service bays and pickup & drop."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import forbid, owns_booking
from ..database import get_db
from ..deps import get_current_user, require_permission, require_technician_or
from ..models import Booking, PickupDropRequest, ServiceBay, Technician, User
from ..permissions import CUSTOMER, DRIVER, VIEW_PICKUPS, VIEW_WORKSHOP, has_permission
from ..schemas import AssignDriverIn, BayEditIn, BayIn, BayUpdateIn, PickupCreateIn, PickupStatusIn, TechnicianUpdateIn
from ..services import bays as bay_service, pickups
from ..services.common import ServiceError, log_action, new_id, notify_user
from ..services.bookings import get_booking
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api", tags=["workshop"])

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
    if tech.shift_start >= tech.shift_end:  # "HH:MM" strings compare in time order
        db.rollback()
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Shift must end after it starts")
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


# ------------------------------------------------------------------ workshop setup (workshop.setup): add, rename, retire bays
_setup = require_permission("workshop.setup")


@router.post("/bays", status_code=status.HTTP_201_CREATED)
def add_bay(body: BayIn, user: User = Depends(_setup), db: Session = Depends(get_db)):
    return serialize(bay_service.add(db, user, body))


@router.put("/bays/{bay_id}")
def edit_bay(bay_id: str, body: BayEditIn, user: User = Depends(_setup), db: Session = Depends(get_db)):
    return serialize(bay_service.edit(db, user, bay_id, body))


@router.post("/bays/{bay_id}/retire")
def retire_bay(bay_id: str, user: User = Depends(_setup), db: Session = Depends(get_db)):
    return serialize(bay_service.retire(db, user, bay_id))


@router.post("/bays/{bay_id}/restore")
def restore_bay(bay_id: str, user: User = Depends(_setup), db: Session = Depends(get_db)):
    return serialize(bay_service.restore(db, user, bay_id))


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


def _driver_account(db: Session, user_id: str) -> User:
    user = db.get(User, user_id)
    if user is None or user.role != DRIVER or not user.is_active:
        raise ServiceError("Pick an active driver account from the team", 422)
    return user


@router.get("/drivers")
def list_drivers(_: User = Depends(require_permission("pickup.manage")), db: Session = Depends(get_db)):
    """Active driver accounts for the assign dropdown, with how many open trips each has."""
    open_trips = dict(db.execute(
        select(PickupDropRequest.driver_user_id, func.count())
        .where(PickupDropRequest.driver_user_id.is_not(None), PickupDropRequest.status != "DELIVERED")
        .group_by(PickupDropRequest.driver_user_id)
    ).all())
    drivers = db.scalars(select(User).where(User.role == DRIVER, User.is_active.is_(True)).order_by(User.name))
    return [{"id": d.id, "name": d.name, "phone": d.phone, "openTrips": open_trips.get(d.id, 0)} for d in drivers]


@router.post("/pickup-drop/{ref}/assign-driver")
def assign_driver(ref: str, body: AssignDriverIn, admin: User = Depends(require_permission("pickup.manage")), db: Session = Depends(get_db)):
    req = _get_request(db, ref)
    if req.status == "DELIVERED":
        raise HTTPException(status.HTTP_409_CONFLICT, "Request is already delivered")
    if body.driver_user_id:
        driver = _driver_account(db, body.driver_user_id)
        req.driver_user_id, req.driver_name, req.driver_phone = driver.id, driver.name, driver.phone
        notify_user(db, driver.id, "New trip assigned",
                    f"{req.customer_name}, {req.vehicle_info} on {req.date} at {req.time}. Address: {req.pickup_address}", "info", "/driver")
    else:  # an outside driver, typed in
        req.driver_user_id, req.driver_name, req.driver_phone = None, body.driver_name, body.driver_phone
    if req.status == "REQUESTED":
        req.status = "DRIVER_ASSIGNED"
    booking = db.get(Booking, req.booking_id)
    if booking:
        booking.driver_name = req.driver_name
        notify_user(db, booking.user_id, "Driver Assigned",
                    f"{req.driver_name} ({req.driver_phone}) will handle your vehicle pickup/drop.", "info", f"/service/{booking.id}")
    log_action(db, admin.role, admin.name, "ASSIGN_DRIVER", f"Driver {req.driver_name} assigned to {req.booking_id}.", user_id=admin.id, entity="PickupDropRequest", entity_id=req.id)
    db.commit()
    return serialize(req)


@router.post("/pickup-drop/{ref}/status")
def update_pickup_status(ref: str, body: PickupStatusIn, admin: User = Depends(require_permission("pickup.manage")), db: Session = Depends(get_db)):
    req = pickups.advance(db, _get_request(db, ref), body.status, admin, body.notes)
    db.commit()
    return serialize(req)
