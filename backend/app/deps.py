from typing import Callable, Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from .database import get_db
from .models import User
from .permissions import ADMIN, STAFF, TECHNICIAN, has_permission
from .security import decode_token

bearer = HTTPBearer(auto_error=False)

# While users.must_change_password is set, only these endpoints work (the "set your password" screen).
_PASSWORD_CHANGE_PATHS = {"/api/auth/me", "/api/auth/change-password"}


def get_optional_user(
    creds: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    db: Session = Depends(get_db),
) -> Optional[User]:
    if creds is None:
        return None
    payload = decode_token(creds.credentials)
    if not payload:
        return None
    user = db.get(User, payload["sub"])
    if user is None or not user.is_active:
        return None
    if payload.get("ver", 0) != (user.token_version or 0):
        return None  # password changed/reset or account deactivated since this token was issued
    return user


def get_current_user(request: Request, user: Optional[User] = Depends(get_optional_user)) -> User:
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Not authenticated", headers={"WWW-Authenticate": "Bearer"})
    if user.must_change_password and request.url.path not in _PASSWORD_CHANGE_PATHS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Please set a new password before continuing")
    return user


def _deny() -> HTTPException:
    return HTTPException(status.HTTP_403_FORBIDDEN, "You do not have permission to perform this action")


def require_roles(*roles: str) -> Callable[[User], User]:
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role not in roles:
            raise _deny()
        return user

    return checker


def require_permission(*keys: str) -> Callable[[User], User]:
    """Admin, or a staff member holding at least one of the keys."""
    def checker(user: User = Depends(get_current_user)) -> User:
        if not has_permission(user, *keys):
            raise _deny()
        return user

    return checker


def require_technician_or(*keys: str) -> Callable[[User], User]:
    """A technician (handlers then limit them to their own jobs), or back office with one of the keys."""
    def checker(user: User = Depends(get_current_user)) -> User:
        if user.role != TECHNICIAN and not has_permission(user, *keys):
            raise _deny()
        return user

    return checker


# Owner-only actions (staff accounts, site settings). Never grantable to staff.
require_admin = require_roles(ADMIN)
# Anyone who works at the garage; handlers narrow it down further.
require_staff = require_roles(ADMIN, STAFF, TECHNICIAN)
