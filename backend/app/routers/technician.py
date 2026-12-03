"""Technician summary: own bay, shift and performance; the same numbers for workshop staff."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..access import technician_for_user
from ..database import get_db
from ..deps import require_permission, require_roles
from ..models import Technician, User
from ..permissions import TECHNICIAN, VIEW_WORKSHOP
from ..services import technicians

router = APIRouter(prefix="/api", tags=["technicians"])
_floor = require_permission(*VIEW_WORKSHOP)


@router.get("/technician/me/summary")
def my_summary(user: User = Depends(require_roles(TECHNICIAN)), db: Session = Depends(get_db)):
    tech = technician_for_user(db, user)
    if tech is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No technician profile is linked to this account")
    return technicians.summary(db, tech)


@router.get("/technicians/performance")
def all_performance(staff: User = Depends(_floor), db: Session = Depends(get_db)):
    return [technicians.performance(db, t) for t in db.scalars(select(Technician).order_by(Technician.id))]


@router.get("/technicians/{tech_id}/summary")
def technician_summary(tech_id: str, staff: User = Depends(_floor), db: Session = Depends(get_db)):
    tech = db.get(Technician, tech_id)
    if tech is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Technician not found")
    return technicians.summary(db, tech)
