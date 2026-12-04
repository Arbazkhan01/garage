import math
import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import AuditLog, Notification, Technician, User
from ..permissions import ADMIN, ROLES, STAFF, has_permission

IST = timezone(timedelta(hours=5, minutes=30))


class ServiceError(Exception):
    """Business-rule violation; mapped to an HTTP error response in main.py."""

    def __init__(self, message: str, status_code: int = 400):
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def new_id(prefix: str) -> str:
    return f"{prefix}-{uuid.uuid4().hex[:10]}"


def js_round(x: float) -> int:
    """JavaScript Math.round (half rounds up) so prices match the frontend exactly."""
    return int(math.floor(x + 0.5))


def ist_now() -> datetime:
    return datetime.now(IST)


def ist_today():
    """Today's date at the garage (India), whatever the server's time zone. Used for promises, overdue, reminders."""
    return ist_now().date()


def note_stamp(text: str) -> str:
    """Job card note line: '[09:32:10 AM] text' (workshop local time)."""
    return f"[{ist_now().strftime('%I:%M:%S %p')}] {text}"


def inr(value: float) -> str:
    """Indian digit grouping, e.g. 1234567 -> '12,34,567'."""
    s = str(int(round(value)))
    if len(s) <= 3:
        return s
    head, tail = s[:-3], s[-3:]
    parts = []
    while len(head) > 2:
        parts.insert(0, head[-2:])
        head = head[:-2]
    if head:
        parts.insert(0, head)
    return ",".join(parts) + "," + tail


# ------------------------------------------------------------------ audit & notifications
def log_action(
    db: Session,
    role: str,
    user_name: str,
    action: str,
    details: str,
    *,
    user_id: str = "system",
    entity: str = "",
    entity_id: str = "",
) -> None:
    db.add(
        AuditLog(
            id=new_id("log"),
            user_id=user_id,
            user_name=user_name,
            user_role=role if role in ROLES else ADMIN,
            action=action,
            entity=entity or action.split("_")[-1].title(),
            entity_id=entity_id,
            details=details,
        )
    )


def resolve_user_id(db: Session, target: str) -> str:
    """Notification targets may be a user id, an email, or a technician id (tech-1)."""
    if "@" in target:
        user = db.scalar(select(User).where(User.email == target.lower()))
        return user.id if user else target
    tech = db.get(Technician, target)
    if tech is not None and tech.user_id:
        return tech.user_id
    return target


def notify_user(
    db: Session,
    target: str | None,
    title: str,
    message: str,
    type_: str = "info",
    link: str | None = None,
) -> None:
    if not target:
        return
    db.add(
        Notification(
            id=new_id("ntf"),
            user_id=resolve_user_id(db, target),
            title=title,
            message=message,
            type=type_,
            link=link,
        )
    )


def notify_admins(
    db: Session, title: str, message: str, type_: str = "info", link: str | None = None, *, permission: str | None = None
) -> None:
    """Notify every active owner, plus staff holding `permission` (the people who can act on it)."""
    roles = (ADMIN, STAFF) if permission else (ADMIN,)
    for user in db.scalars(select(User).where(User.role.in_(roles), User.is_active.is_(True))):
        if user.role == ADMIN or has_permission(user, permission):
            notify_user(db, user.id, title, message, type_, link)
