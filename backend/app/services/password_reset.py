"""Forgot-password codes.

1. request(): makes a 6-digit code, emails it to the account's email address and returns a signed
   "challenge" (a JWT holding only a hash of the code). Unknown accounts get a challenge too, so the
   answer never reveals whether an account exists.
2. verify(): checks the code against the challenge. Each challenge allows MAX_ATTEMPTS wrong codes and
   works once; on success it returns the short-lived reset token that /auth/reset-password takes.

The code never appears in an API response. Without SMTP, in DEBUG it is printed to the backend console.
"""
import hashlib
import hmac
import logging
import secrets
import threading
import time
import uuid

from sqlalchemy.orm import Session

from ..config import get_settings
from ..models import Setting, User
from ..security import create_token, decode_token
from . import mailer

logger = logging.getLogger("uvicorn.error")

CODE_MINUTES = 15
RESET_TOKEN_MINUTES = 15
MAX_ATTEMPTS = 5

_lock = threading.Lock()
_attempts: dict[str, tuple[int, float]] = {}  # challenge id -> (wrong codes so far or -1 when used, expiry)


def _digest(challenge_id: str, code: str) -> str:
    key = get_settings().jwt_secret.encode()
    return hmac.new(key, f"{challenge_id}:{code}".encode(), hashlib.sha256).hexdigest()


def _garage_name(db: Session) -> str:
    brand = db.get(Setting, "brand_info")
    return (brand.value or {}).get("name", "Car On Mechanic") if brand else "Car On Mechanic"


def request(db: Session, user: User | None) -> tuple[str, tuple[str, str, str] | None]:
    """Returns (challenge, email to send or None). The caller sends the email in the background."""
    challenge_id = uuid.uuid4().hex
    code = f"{secrets.randbelow(10**6):06d}"
    subject = user.id if user and user.is_active else f"none-{uuid.uuid4().hex}"
    challenge = create_token(
        subject, purpose="reset-code", expires_minutes=CODE_MINUTES, jti=challenge_id,
        ver=(user.token_version or 0) if user else 0, code=_digest(challenge_id, code),
    )
    if not user or not user.is_active:
        return challenge, None
    garage = _garage_name(db)
    body = (
        f"Hello {user.name},\n\nYour {garage} password reset code is {code}.\n"
        f"It expires in {CODE_MINUTES} minutes. If you did not ask for this, ignore this email; your password stays the same.\n"
    )
    if not mailer.enabled():
        if get_settings().debug:
            logger.warning("SMTP is not configured. Password reset code for %s: %s", user.email, code)
        else:
            logger.error("SMTP is not configured: could not send a password reset code to %s", user.email)
        return challenge, None
    return challenge, (user.email, f"{garage} password reset code", body)


def verify(db: Session, challenge: str, code: str) -> str | None:
    """The reset token, or None when the code is wrong, used up or expired."""
    payload = decode_token(challenge, purpose="reset-code")
    if not payload or not payload.get("jti"):
        return None
    cid = payload["jti"]
    now = time.time()
    with _lock:
        for k in [k for k, (_, exp) in _attempts.items() if exp < now]:
            del _attempts[k]
        tries, _ = _attempts.get(cid, (0, payload["exp"]))
        if tries < 0 or tries >= MAX_ATTEMPTS:
            return None
        if not hmac.compare_digest(payload.get("code", ""), _digest(cid, code.strip())):
            _attempts[cid] = (tries + 1, payload["exp"])
            return None
        _attempts[cid] = (-1, payload["exp"])  # a challenge works once
    user = db.get(User, payload["sub"])
    if user is None or not user.is_active or payload.get("ver", 0) != (user.token_version or 0):
        return None
    return create_token(user.id, purpose="reset", expires_minutes=RESET_TOKEN_MINUTES, ver=user.token_version or 0)


def attempts_left(challenge: str) -> int:
    payload = decode_token(challenge, purpose="reset-code")
    if not payload:
        return 0
    with _lock:
        tries, _ = _attempts.get(payload.get("jti", ""), (0, 0))
    return 0 if tries < 0 else max(0, MAX_ATTEMPTS - tries)
