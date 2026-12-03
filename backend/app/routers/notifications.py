from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, require_admin, require_permission
from ..models import AuditLog, Notification, User
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api", tags=["notifications"])


@router.get("/notifications")
def my_notifications(unread_only: bool = False, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    q = select(Notification).where(Notification.user_id.in_([user.id, user.email])).order_by(Notification.created_at.desc())
    if unread_only:
        q = q.where(Notification.read.is_(False))
    return serialize_many(db.scalars(q.limit(200)))


@router.get("/notifications/unread-count")
def unread_count(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    count = db.scalar(
        select(func.count()).select_from(Notification).where(
            Notification.user_id.in_([user.id, user.email]), Notification.read.is_(False)
        )
    )
    return {"count": count or 0}


@router.post("/notifications/read-all")
def mark_all_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(update(Notification).where(Notification.user_id.in_([user.id, user.email])).values(read=True))
    db.commit()
    return {"message": "All notifications marked as read"}


@router.post("/notifications/{notification_id}/read")
def mark_read(notification_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    note = db.get(Notification, notification_id)
    if note is None or note.user_id not in (user.id, user.email):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Notification not found")
    note.read = True
    db.commit()
    return serialize(note)


@router.get("/audit-logs")
def audit_logs(
    action: str | None = None,
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
    admin: User = Depends(require_permission("audit.view")),
    db: Session = Depends(get_db),
):
    q = select(AuditLog).order_by(AuditLog.timestamp.desc())
    if action:
        q = q.where(AuditLog.action == action)
    return serialize_many(db.scalars(q.limit(limit).offset(offset)))


@router.get("/admin/users")
def list_users(role: str | None = None, admin: User = Depends(require_admin), db: Session = Depends(get_db)):
    q = select(User).order_by(User.created_at.desc())
    if role:
        q = q.where(User.role == role)
    return serialize_many(db.scalars(q))
