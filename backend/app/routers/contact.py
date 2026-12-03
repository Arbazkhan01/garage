"""Website contact form: guests (or signed-in customers) send a message, admins follow it up."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_optional_user, require_permission
from ..models import ContactMessage, User
from ..ratelimit import rate_limit
from ..schemas import ContactIn, ContactStatusIn
from ..services.common import new_id, notify_admins
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api/contact", tags=["contact"])

_RECEIVED = {"message": "Thanks! We have received your message and will get back to you soon."}


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("contact", 5, 3600))])
def send_message(body: ContactIn, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    if body.website:  # honeypot filled in: a bot. Pretend it worked so it doesn't retry.
        return _RECEIVED
    msg = ContactMessage(
        id=new_id("msg"),
        name=body.name,
        phone=body.phone,
        email=body.email,
        message=body.message,
        user_id=user.id if user else None,
    )
    db.add(msg)
    preview = body.message if len(body.message) <= 140 else body.message[:137] + "..."
    notify_admins(db, f"New enquiry from {body.name}", f"{body.phone}: {preview}", "info", "/admin", permission="enquiries.manage")
    db.commit()
    return {**_RECEIVED, "id": msg.id}


@router.get("", dependencies=[Depends(require_permission("enquiries.manage"))])
def list_messages(status_: str | None = Query(default=None, alias="status"), db: Session = Depends(get_db)):
    q = select(ContactMessage).order_by(ContactMessage.created_at.desc())
    if status_:
        q = q.where(ContactMessage.status == status_)
    return serialize_many(db.scalars(q.limit(500)))


@router.patch("/{message_id}", dependencies=[Depends(require_permission("enquiries.manage"))])
def update_status(message_id: str, body: ContactStatusIn, db: Session = Depends(get_db)):
    msg = db.get(ContactMessage, message_id)
    if msg is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Message not found")
    msg.status = body.status
    db.commit()
    return serialize(msg)
