"""Staff accounts: the owner creates, edits, deactivates and resets passwords for everyone who works at the garage.

Owner-only on purpose (no permission key grants this), so a staff member can never raise their own rights.
"""
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import technician_for_user
from ..database import get_db
from ..deps import require_admin
from ..models import Technician, User
from ..permissions import ADMIN, PERMISSIONS, PRESETS, STAFF, STAFF_ROLES, TECHNICIAN, serialize_user
from ..schemas import StaffCreateIn, StaffPasswordIn, StaffUpdateIn
from ..security import hash_password
from ..services.common import log_action, new_id

router = APIRouter(prefix="/api/admin", tags=["staff"])


def _row(db: Session, user: User) -> dict:
    data = serialize_user(user)
    if user.role == TECHNICIAN:
        tech = technician_for_user(db, user)
        data["technicianId"] = tech.id if tech else None
    return data


def _get_staff(db: Session, user_id: str) -> User:
    user = db.get(User, user_id)
    if user is None or user.role not in STAFF_ROLES:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Staff account not found")
    return user


def _ensure_technician_profile(db: Session, user: User, specialization: str | None = None, experience: int | None = None) -> Technician:
    """Every technician login needs a technicians row: that's what bookings and job cards are assigned to."""
    tech = technician_for_user(db, user)
    if tech is None:
        tech = Technician(id=new_id("tech"), user_id=user.id, name=user.name, phone=user.phone, role="Technician",
                          specialization=specialization or "", experience_years=experience or 0, status="available")
        db.add(tech)
    elif tech.status == "off_duty":
        tech.status = "available"
    return tech


def _set_off_duty(db: Session, user: User) -> None:
    tech = technician_for_user(db, user)
    if tech is not None:
        tech.status = "off_duty"


def _other_active_admins(db: Session, user: User) -> int:
    return db.scalar(select(func.count()).select_from(User).where(User.role == ADMIN, User.is_active.is_(True), User.id != user.id)) or 0


@router.get("/permissions")
def permission_catalogue(_: User = Depends(require_admin)):
    """Everything the staff editor needs: the permission keys, presets and assignable roles."""
    return {
        "permissions": [{"key": k, "label": label, "description": desc} for k, (label, desc) in PERMISSIONS.items()],
        "presets": PRESETS,
        "roles": list(STAFF_ROLES),
    }


@router.get("/staff")
def list_staff(_: User = Depends(require_admin), db: Session = Depends(get_db)):
    users = db.scalars(select(User).where(User.role.in_(STAFF_ROLES)).order_by(User.role, User.name))
    return [_row(db, u) for u in users]


@router.post("/staff", status_code=status.HTTP_201_CREATED)
def create_staff(body: StaffCreateIn, owner: User = Depends(require_admin), db: Session = Depends(get_db)):
    email = body.email.strip().lower()
    if db.scalar(select(User.id).where(func.lower(User.email) == email)):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists (it may be a customer account)")
    user = User(
        id=new_id("user"),
        name=body.name.strip(),
        email=email,
        phone=body.phone.strip(),
        role=body.role,
        permissions=body.permissions if body.role == STAFF else None,
        member_since=date.today().strftime("%B %Y"),
        password_hash=hash_password(body.password),
        must_change_password=True,
    )
    db.add(user)
    db.flush()
    if body.role == TECHNICIAN:
        _ensure_technician_profile(db, user, body.specialization, body.experience_years)
    perms = f", permissions: {', '.join(body.permissions) or 'none'}" if body.role == STAFF else ""
    log_action(db, owner.role, owner.name, "CREATE_STAFF", f"Created {body.role} account {email}{perms}.",
               user_id=owner.id, entity="User", entity_id=user.id)
    db.commit()
    return _row(db, user)


@router.patch("/staff/{user_id}")
def update_staff(user_id: str, body: StaffUpdateIn, owner: User = Depends(require_admin), db: Session = Depends(get_db)):
    user = _get_staff(db, user_id)
    changes = body.model_dump(exclude_unset=True)
    new_role = changes.get("role", user.role)
    deactivating = changes.get("is_active") is False and user.is_active

    if user.id == owner.id and (new_role != user.role or deactivating):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You can't change your own role or deactivate yourself")
    if user.role == ADMIN and user.is_active and (new_role != ADMIN or deactivating) and _other_active_admins(db, user) == 0:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This is the last active owner account; add another owner first")

    summary = []
    for field in ("name", "phone"):
        if field in changes and changes[field] is not None:
            setattr(user, field, changes[field].strip())
            summary.append(field)
    if user.role == TECHNICIAN and summary:
        tech = technician_for_user(db, user)
        if tech is not None:
            tech.name, tech.phone = user.name, user.phone

    if new_role != user.role:
        if user.role == TECHNICIAN:
            _set_off_duty(db, user)
        summary.append(f"role {user.role} -> {new_role}")
        user.role = new_role
        if new_role == TECHNICIAN:
            _ensure_technician_profile(db, user)
    if new_role == STAFF:
        if "permissions" in changes and changes["permissions"] is not None:
            user.permissions = changes["permissions"]
            summary.append(f"permissions: {', '.join(user.permissions) or 'none'}")
    else:
        user.permissions = None

    if "is_active" in changes and changes["is_active"] is not None and changes["is_active"] != user.is_active:
        user.is_active = changes["is_active"]
        if user.is_active:
            if user.role == TECHNICIAN:
                _ensure_technician_profile(db, user)
            summary.append("reactivated")
        else:
            user.token_version = (user.token_version or 0) + 1  # end every session now
            if user.role == TECHNICIAN:
                _set_off_duty(db, user)
            summary.append("deactivated")

    if summary:
        log_action(db, owner.role, owner.name, "UPDATE_STAFF", f"{user.email}: {'; '.join(summary)}.",
                   user_id=owner.id, entity="User", entity_id=user.id)
    db.commit()
    return _row(db, user)


@router.post("/staff/{user_id}/reset-password")
def reset_staff_password(user_id: str, body: StaffPasswordIn, owner: User = Depends(require_admin), db: Session = Depends(get_db)):
    user = _get_staff(db, user_id)
    user.password_hash = hash_password(body.password)
    user.must_change_password = True
    user.token_version = (user.token_version or 0) + 1  # sign them out everywhere
    log_action(db, owner.role, owner.name, "RESET_STAFF_PASSWORD", f"Password reset for {user.email}.",
               user_id=owner.id, entity="User", entity_id=user.id)
    db.commit()
    return {"message": "Password reset. They must choose a new one at next login.", "user": _row(db, user)}
