"""Driver portal: a driver sees only the pickups/drops assigned to them and records each step from the road."""
from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_roles
from ..models import PickupDropRequest, User
from ..permissions import DRIVER
from ..schemas import DriverAdvanceIn
from ..services import pickups
from ..services.common import ServiceError

router = APIRouter(prefix="/api/driver", tags=["driver"])
_driver = require_roles(DRIVER)

# Allow-list of what a driver gets: enough to do the trip, nothing about money or the customer's email.
_TASK_FIELDS = ("id", "booking_id", "customer_name", "customer_phone", "vehicle_info", "pickup_address", "drop_address",
                "date", "time", "status", "notes")
_RECENT_DAYS = 14


def _task(req: PickupDropRequest) -> dict:
    data = {"".join(w if i == 0 else w.title() for i, w in enumerate(k.split("_"))): getattr(req, k) for k in _TASK_FIELDS}
    data["nextStatus"] = pickups.driver_next_step(req)
    # Waiting on the workshop: the car is in service, the workshop marks it ready before the drop.
    data["waitingFor"] = "workshop" if req.status == "AT_WORKSHOP" else None
    return data


def _own_task(db: Session, driver: User, ref: str) -> PickupDropRequest:
    req = db.get(PickupDropRequest, ref)
    if req is None or req.driver_user_id != driver.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Trip not found")  # 404, not 403: don't confirm other trips exist
    return req


@router.get("/tasks")
def my_tasks(driver: User = Depends(_driver), db: Session = Depends(get_db)):
    """Open trips plus the ones delivered in the last two weeks, soonest first."""
    since = (date.today() - timedelta(days=_RECENT_DAYS)).isoformat()
    q = (
        select(PickupDropRequest)
        .where(PickupDropRequest.driver_user_id == driver.id)
        .where(or_(PickupDropRequest.status != "DELIVERED", PickupDropRequest.date >= since))
        .order_by(PickupDropRequest.date, PickupDropRequest.time)
    )
    return [_task(r) for r in db.scalars(q)]


@router.post("/tasks/{ref}/advance")
def advance_task(ref: str, body: DriverAdvanceIn, driver: User = Depends(_driver), db: Session = Depends(get_db)):
    req = _own_task(db, driver, ref)
    expected = pickups.driver_next_step(req)
    if body.status != expected:
        hint = f"next step is {expected}" if expected else "the workshop has to mark the car ready first"
        raise ServiceError(f"Can't move from {req.status} to {body.status}: {hint}", 409)
    pickups.advance(db, req, body.status, driver, body.note)
    db.commit()
    return _task(req)
