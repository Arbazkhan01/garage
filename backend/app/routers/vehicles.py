from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user
from ..models import ServiceHistory, User, Vehicle
from ..permissions import VIEW_ALL_VEHICLES, VIEW_SERVICE_HISTORY, has_permission
from ..schemas import VehicleIn
from ..services.common import new_id
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api", tags=["vehicles"])


def _own_vehicle(db: Session, user: User, vehicle_id: str) -> Vehicle:
    vehicle = db.get(Vehicle, vehicle_id)
    if vehicle is None or (vehicle.user_id != user.id and not has_permission(user, *VIEW_ALL_VEHICLES)):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vehicle not found")
    return vehicle


@router.get("/vehicles")
def list_vehicles(
    user_id: str | None = Query(default=None, alias="userId", description="Back office only"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = select(Vehicle).order_by(Vehicle.created_at.desc())
    if has_permission(user, *VIEW_ALL_VEHICLES):
        if user_id:
            q = q.where(Vehicle.user_id == user_id)
    else:
        q = q.where(Vehicle.user_id == user.id)
    return serialize_many(db.scalars(q))


@router.post("/vehicles", status_code=status.HTTP_201_CREATED)
def add_vehicle(body: VehicleIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    reg = body.reg_number.strip().upper()
    if db.scalar(select(Vehicle.id).where(Vehicle.user_id == user.id, func.upper(Vehicle.reg_number) == reg)):
        raise HTTPException(status.HTTP_409_CONFLICT, "You have already added a vehicle with this registration number")
    vehicle = Vehicle(id=new_id("veh"), user_id=user.id, **{**body.model_dump(), "reg_number": reg})
    db.add(vehicle)
    db.commit()
    return serialize(vehicle)


@router.put("/vehicles/{vehicle_id}")
def update_vehicle(vehicle_id: str, body: VehicleIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    vehicle = _own_vehicle(db, user, vehicle_id)
    for field, value in {**body.model_dump(), "reg_number": body.reg_number.strip().upper()}.items():
        setattr(vehicle, field, value)
    db.commit()
    return serialize(vehicle)


@router.delete("/vehicles/{vehicle_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_vehicle(vehicle_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.delete(_own_vehicle(db, user, vehicle_id))
    db.commit()


# ------------------------------------------------------------------ service history
@router.get("/service-history")
def service_history(
    vehicle_reg: str | None = Query(default=None, alias="vehicleReg"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = select(ServiceHistory).order_by(ServiceHistory.date.desc())
    if not has_permission(user, *VIEW_SERVICE_HISTORY):
        my_regs = select(func.upper(Vehicle.reg_number)).where(Vehicle.user_id == user.id)
        q = q.where((func.lower(ServiceHistory.customer_email) == user.email.lower()) | func.upper(ServiceHistory.vehicle_reg).in_(my_regs))
    if vehicle_reg:
        q = q.where(func.upper(ServiceHistory.vehicle_reg) == vehicle_reg.strip().upper())
    return serialize_many(db.scalars(q))
