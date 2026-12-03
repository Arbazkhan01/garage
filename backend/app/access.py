"""Ownership / visibility rules shared by the routers.

Every rule names each role explicitly: a role that isn't listed sees nothing (deny by default), so a
new role can never inherit the owner's view by falling through an `else`.
"""
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Booking, JobCard, Technician, User
from .permissions import CUSTOMER, TECHNICIAN, VIEW_BOOKINGS, VIEW_JOB_CARDS, has_permission


def technician_for_user(db: Session, user: User) -> Technician | None:
    return db.scalar(select(Technician).where(Technician.user_id == user.id))


def owns_booking(user: User, booking: Booking) -> bool:
    return booking.user_id == user.id or booking.customer_email.lower() == user.email.lower()


def can_view_booking(db: Session, user: User, booking: Booking) -> bool:
    if has_permission(user, *VIEW_BOOKINGS):
        return True
    if user.role == TECHNICIAN:
        tech = technician_for_user(db, user)
        return tech is not None and booking.technician_id == tech.id
    if user.role == CUSTOMER:
        return owns_booking(user, booking)
    return False


def user_booking_ids(user: User):
    """Subquery of booking ids a customer owns (by account, or by the email on the booking)."""
    return select(Booking.id).where((Booking.user_id == user.id) | (func.lower(Booking.customer_email) == user.email.lower()))


def booking_scope(db: Session, user: User):
    """WHERE clause limiting a Booking query to what the user may see (None = everything). 403 for anyone else."""
    if has_permission(user, *VIEW_BOOKINGS):
        return None
    if user.role == TECHNICIAN:
        tech = technician_for_user(db, user)
        return Booking.technician_id == (tech.id if tech else "__none__")
    if user.role == CUSTOMER:
        return (Booking.user_id == user.id) | (func.lower(Booking.customer_email) == user.email.lower())
    raise forbid()


def can_view_job_card(db: Session, user: User, jc: JobCard) -> bool:
    if has_permission(user, *VIEW_JOB_CARDS):
        return True
    if user.role == TECHNICIAN:
        tech = technician_for_user(db, user)
        return tech is not None and jc.assigned_technician_id == tech.id
    if user.role == CUSTOMER:
        return jc.customer_email.lower() == user.email.lower() or jc.booking_id in set(db.scalars(user_booking_ids(user)))
    return False


def job_card_scope(db: Session, user: User):
    """WHERE clause limiting a JobCard query to what the user may see (None = everything). 403 for anyone else."""
    if has_permission(user, *VIEW_JOB_CARDS):
        return None
    if user.role == TECHNICIAN:
        tech = technician_for_user(db, user)
        return JobCard.assigned_technician_id == (tech.id if tech else "__none__")
    if user.role == CUSTOMER:
        return (func.lower(JobCard.customer_email) == user.email.lower()) | JobCard.booking_id.in_(user_booking_ids(user))
    raise forbid()


def can_modify_job_card(db: Session, user: User, jc: JobCard) -> bool:
    """Back office with jobcards.manage may work any job; technicians only the ones assigned to them."""
    if has_permission(user, "jobcards.manage"):
        return True
    if user.role == TECHNICIAN:
        tech = technician_for_user(db, user)
        return tech is not None and jc.assigned_technician_id == tech.id
    return False


def forbid() -> HTTPException:
    return HTTPException(status.HTTP_403_FORBIDDEN, "You do not have access to this resource")
