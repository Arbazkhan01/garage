"""Website content the owner edits (content.manage). Stored in settings; the public site reads it via /api/settings
(catalog.PUBLIC_SETTINGS) and falls back to the bundled text in frontend/src/data/automotiveData.ts when unset."""
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_permission
from ..models import Setting, User
from ..schemas import SiteOfferIn, SiteStatsIn, SiteTeamIn
from ..services.common import log_action

router = APIRouter(prefix="/api/site-content", tags=["website content"])
_editor = require_permission("content.manage")


def _save(db: Session, user: User, part: str, body: BaseModel) -> dict:
    key = f"site_{part}"
    value = body.model_dump(by_alias=True, exclude_none=True)
    row = db.get(Setting, key)
    if row is None:
        db.add(Setting(key=key, value=value))
    else:
        row.value = value
    log_action(db, user.role, user.name, "UPDATE_SITE_CONTENT", f"Website {part} updated", user_id=user.id, entity="Setting", entity_id=key)
    db.commit()
    return value


@router.put("/offer")
def save_offer(body: SiteOfferIn, user: User = Depends(_editor), db: Session = Depends(get_db)):
    return _save(db, user, "offer", body)


@router.put("/stats")
def save_stats(body: SiteStatsIn, user: User = Depends(_editor), db: Session = Depends(get_db)):
    return _save(db, user, "stats", body)


@router.put("/team")
def save_team(body: SiteTeamIn, user: User = Depends(_editor), db: Session = Depends(get_db)):
    return _save(db, user, "team", body)
