from datetime import date

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import get_settings
from ..database import get_db
from ..deps import get_current_user
from ..models import User, utcnow
from ..permissions import serialize_user
from ..ratelimit import rate_limit
from ..schemas import (
    ChangePasswordIn,
    ForgotPasswordIn,
    LoginIn,
    ProfileUpdateIn,
    RegisterIn,
    ResetPasswordIn,
    VerifyResetCodeIn,
)
from ..security import create_token, decode_token, hash_password, verify_password
from ..services import mailer, password_reset
from ..services.common import log_action, new_id

router = APIRouter(prefix="/api/auth", tags=["auth"])
settings = get_settings()

# Constant-time-ish defence against user enumeration: always run a bcrypt check.
_DUMMY_HASH = hash_password("not-a-real-password")


def _find_by_identifier(db: Session, identifier: str) -> User | None:
    ident = identifier.strip()
    if "@" in ident:
        return db.scalar(select(User).where(func.lower(User.email) == ident.lower()))
    digits = "".join(c for c in ident if c.isdigit())
    if len(digits) >= 7:
        for user in db.scalars(select(User).where(User.phone != "")):
            if "".join(c for c in user.phone if c.isdigit()).endswith(digits[-10:]):
                return user
    return None


def _token_response(user: User) -> dict:
    token = create_token(user.id, role=user.role, ver=user.token_version or 0)
    return {"accessToken": token, "tokenType": "bearer", "user": serialize_user(user)}


@router.post("/login", dependencies=[Depends(rate_limit("login", 10, 60)), Depends(rate_limit("login-hourly", 50, 3600))])
def login(body: LoginIn, db: Session = Depends(get_db)):
    user = _find_by_identifier(db, body.identifier)
    ok = verify_password(body.password, user.password_hash if user else _DUMMY_HASH)
    if not user or not ok or not user.is_active:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Invalid email/phone or password")
    user.last_login_at = utcnow()
    db.commit()
    return _token_response(user)


@router.post("/register", status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("register", 5, 3600))])
def register(body: RegisterIn, db: Session = Depends(get_db)):
    if db.scalar(select(User.id).where(func.lower(User.email) == body.email.lower())):
        raise HTTPException(status.HTTP_409_CONFLICT, "An account with this email already exists")
    user = User(
        id=new_id("user"),
        name=body.name.strip(),
        email=body.email.lower(),
        phone=body.phone.strip(),
        role="customer",  # self-registration is always a customer
        address=body.address,
        member_since=date.today().strftime("%B %Y"),
        password_hash=hash_password(body.password),
    )
    db.add(user)
    log_action(db, "customer", user.name, "REGISTER_USER", f"New customer account created: {user.email}", user_id=user.id, entity="User", entity_id=user.id)
    db.commit()
    return _token_response(user)


@router.get("/me")
def me(user: User = Depends(get_current_user)):
    return serialize_user(user)


@router.patch("/me")
def update_me(body: ProfileUpdateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    for field, value in body.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    return serialize_user(user)


@router.post("/change-password", dependencies=[Depends(rate_limit("change-password", 10, 900))])
def change_password(body: ChangePasswordIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Changing the password signs out every other session; the response carries this session's new token."""
    if not verify_password(body.current_password, user.password_hash):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Current password is incorrect")
    if body.new_password == body.current_password:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a password different from the current one")
    user.password_hash = hash_password(body.new_password)
    user.must_change_password = False
    user.token_version = (user.token_version or 0) + 1
    db.commit()
    return {"message": "Password updated", **_token_response(user)}


@router.post("/forgot-password", dependencies=[Depends(rate_limit("forgot-password", 5, 900))])
def forgot_password(body: ForgotPasswordIn, background: BackgroundTasks, db: Session = Depends(get_db)):
    """Emails a 6-digit code to the account's email address and returns a challenge to send back with it.
    The reply is the same whether or not the account exists, and never contains the code."""
    user = _find_by_identifier(db, body.identifier)
    challenge, email = password_reset.request(db, user)
    if email:
        background.add_task(mailer.send, *email)
    return {
        "message": "If an account exists, a 6-digit code has been sent to its email address.",
        "challenge": challenge,
        "expiresInMinutes": password_reset.CODE_MINUTES,
    }


@router.post("/verify-reset-code", dependencies=[Depends(rate_limit("verify-reset-code", 20, 900))])
def verify_reset_code(body: VerifyResetCodeIn, db: Session = Depends(get_db)):
    token = password_reset.verify(db, body.challenge, body.code)
    if token is None:
        left = password_reset.attempts_left(body.challenge)
        detail = (f"That code is not right. {left} attempt{'s' if left != 1 else ''} left." if left
                  else "This code has expired or been used up. Request a new one.")
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail)
    return {"resetToken": token}


@router.post("/reset-password", dependencies=[Depends(rate_limit("reset-password", 10, 900))])
def reset_password(body: ResetPasswordIn, db: Session = Depends(get_db)):
    payload = decode_token(body.token, purpose="reset")
    user = db.get(User, payload["sub"]) if payload else None
    # A reset link works once: using it bumps token_version, which the link was signed with.
    if user is None or payload.get("ver", 0) != (user.token_version or 0):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Reset link is invalid or has expired")
    user.password_hash = hash_password(body.new_password)
    user.must_change_password = False
    user.token_version = (user.token_version or 0) + 1  # sign out every existing session
    db.commit()
    return {"message": "Password has been reset"}
