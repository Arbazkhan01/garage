"""Ownership / visibility rules shared by the routers."""
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import Booking, JobCard, Technician, User


def technician_for_user(db: Session, user: User) -> Technician | None:
    return db.scalar(select(Technician).where(Technician.user_id == user.id))


def owns_booking(user: User, booking: Booking) -> bool:
    return booking.user_id == user.id or booking.customer_email.lower() == user.email.lower()


def can_view_booking(db: Session, user: User, booking: Booking) -> bool:
    if user.role == "admin":
        return True
    if user.role == "technician":
        tech = technician_for_user(db, user)
        return tech is not None and booking.technician_id == tech.id
    return owns_booking(user, booking)


def user_booking_ids(user: User):
    """Subquery of booking ids a customer owns (by account, or by the email on the booking)."""
    return select(Booking.id).where((Booking.user_id == user.id) | (func.lower(Booking.customer_email) == user.email.lower()))


def can_view_job_card(db: Session, user: User, jc: JobCard) -> bool:
    if user.role == "admin":
        return True
    if user.role == "technician":
        tech = technician_for_user(db, user)
        return tech is not None and jc.assigned_technician_id == tech.id
    return jc.customer_email.lower() == user.email.lower() or jc.booking_id in set(db.scalars(user_booking_ids(user)))


def forbid() -> HTTPException:
    return HTTPException(status.HTTP_403_FORBIDDEN, "You do not have access to this resource")
