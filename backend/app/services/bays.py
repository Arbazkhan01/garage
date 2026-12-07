"""Workshop setup: add, rename, retire and restore service bays.

Bays are never deleted: bookings and job cards name them, so a bay that is no longer used is retired
(`active = False`). Retired bays drop out of slot capacity (bookings.bay_capacity), so retiring is refused
when it would leave an upcoming slot with more bookings than bays.
"""
from collections import Counter

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import Booking, JobCard, ServiceBay, User
from ..schemas import BayEditIn, BayIn
from .bookings import bay_capacity
from .common import ServiceError, ist_now, log_action, new_id
from .state_machine import TERMINAL, normalize_status


def _log(db: Session, user: User, action: str, details: str, bay: ServiceBay) -> None:
    log_action(db, user.role, user.name, action, details, user_id=user.id, entity="ServiceBay", entity_id=bay.id)


def _get(db: Session, bay_id: str) -> ServiceBay:
    bay = db.get(ServiceBay, bay_id)
    if bay is None:
        raise ServiceError("Bay not found", 404)
    return bay


def _name_taken(db: Session, name: str, except_id: str | None = None) -> bool:
    q = select(ServiceBay.id).where(func.lower(ServiceBay.name) == name.lower())
    if except_id:
        q = q.where(ServiceBay.id != except_id)
    return db.scalar(q) is not None


def _open_bookings(db: Session, bay_name: str) -> list[Booking]:
    """Bookings in this bay that are not finished or cancelled."""
    rows = db.scalars(select(Booking).where(Booking.bay_number == bay_name))
    return [b for b in rows if normalize_status(b.status) not in TERMINAL]


def _checked_in(db: Session, booking_ids: list[str]) -> set[str]:
    if not booking_ids:
        return set()
    return set(db.scalars(select(JobCard.booking_id).where(JobCard.booking_id.in_(booking_ids))))


def add(db: Session, user: User, body: BayIn) -> ServiceBay:
    if _name_taken(db, body.name):
        raise ServiceError(f"There is already a bay called {body.name}.", 409)
    bay = ServiceBay(id=new_id("bay"), name=body.name, type=body.type, status="empty", active=True)
    db.add(bay)
    _log(db, user, "ADD_BAY", f"Added {bay.name} ({bay.type})", bay)
    db.commit()
    return bay


def edit(db: Session, user: User, bay_id: str, body: BayEditIn) -> ServiceBay:
    bay = _get(db, bay_id)
    notes = []
    if body.type and body.type != bay.type:
        notes.append(f"type {bay.type} -> {body.type}")
        bay.type = body.type
    if body.name and body.name != bay.name:
        if _name_taken(db, body.name, except_id=bay.id):
            raise ServiceError(f"There is already a bay called {body.name}.", 409)
        old = bay.name
        # Open bookings and their job cards refer to the bay by name: they move with it.
        bookings = _open_bookings(db, old)
        for b in bookings:
            b.bay_number = body.name
        ids = [b.id for b in bookings]
        if ids:
            for jc in db.scalars(select(JobCard).where(JobCard.booking_id.in_(ids), JobCard.service_bay == old)):
                jc.service_bay = body.name
        bay.name = body.name
        notes.append(f"renamed {old} -> {body.name}" + (f" ({len(bookings)} open booking(s) moved with it)" if bookings else ""))
    if notes:
        _log(db, user, "EDIT_BAY", f"{bay.name}: {'; '.join(notes)}", bay)
    db.commit()
    return bay


def _overfull_slot(db: Session, active_bays: int) -> tuple[str, str, int] | None:
    """An upcoming (date, slot) with more open bookings than `active_bays`, or None."""
    today = ist_now().date().isoformat()
    rows = db.scalars(select(Booking).where(Booking.service_date >= today))
    counts = Counter((b.service_date, b.service_time) for b in rows if normalize_status(b.status) not in TERMINAL)
    for (day, slot), n in sorted(counts.items()):
        if n > active_bays:
            return day, slot, n
    return None


def retire(db: Session, user: User, bay_id: str) -> ServiceBay:
    bay = _get(db, bay_id)
    if not bay.active:
        return bay
    if bay.status == "occupied":
        raise ServiceError(f"{bay.name} has a car in it right now. Finish or move that job first.", 409)
    open_bookings = _open_bookings(db, bay.name)
    in_workshop = _checked_in(db, [b.id for b in open_bookings])
    if in_workshop:
        raise ServiceError(f"{bay.name} has a checked-in car ({sorted(in_workshop)[0]}). Finish or move that job first.", 409)

    remaining = db.scalar(select(func.count()).select_from(ServiceBay).where(ServiceBay.active.is_(True), ServiceBay.id != bay.id)) or 0
    full = _overfull_slot(db, remaining)
    if remaining == 0 or full:
        where = f" {full[2]} bookings on {full[0]} at {full[1]}" if full else ""
        raise ServiceError(f"Can't retire {bay.name}: there would not be enough bays for{where or ' upcoming bookings'}.", 409)

    bay.active = False
    db.flush()
    # Upcoming bookings that were given this bay move to a free bay in their own slot (past no-shows keep the name).
    today = ist_now().date().isoformat()
    upcoming = [b for b in open_bookings if b.service_date >= today]
    moved = 0
    for b in sorted(upcoming, key=lambda x: (x.service_date, x.service_time)):
        free = bay_capacity(db, b.service_date, b.service_time)["availableBayNames"]
        if not free:
            db.rollback()
            raise ServiceError(f"Can't retire {bay.name}: no free bay for booking {b.id} on {b.service_date} at {b.service_time}.", 409)
        b.bay_number = free[0]
        db.flush()
        moved += 1
    _log(db, user, "RETIRE_BAY", f"Retired {bay.name}" + (f"; moved {moved} upcoming booking(s) to other bays" if moved else ""), bay)
    db.commit()
    return bay


def restore(db: Session, user: User, bay_id: str) -> ServiceBay:
    bay = _get(db, bay_id)
    if not bay.active:
        bay.active = True
        if bay.status == "occupied" and not bay.current_booking_id:
            bay.status = "empty"
        _log(db, user, "RESTORE_BAY", f"Brought back {bay.name}", bay)
        db.commit()
    return bay
