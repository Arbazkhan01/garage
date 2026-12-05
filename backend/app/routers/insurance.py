"""Insurance claims (Part 4): claim details per booking, the insurer receivables list, insurer payments, short close."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_permission
from ..models import InsuranceClaim, User
from ..schemas import InsuranceClaimIn, InsurerPaymentIn, InsuranceShortIn
from ..services import bookings as booking_service
from ..services import insurance

router = APIRouter(prefix="/api", tags=["insurance"])
_editors = require_permission("jobcards.manage", "invoices.manage")


def _claim(db: Session, claim_id: str) -> InsuranceClaim:
    claim = db.get(InsuranceClaim, claim_id)
    if claim is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Insurance claim not found")
    return claim


@router.put("/bookings/{booking_id}/insurance-claim")
def save_claim(booking_id: str, body: InsuranceClaimIn, staff: User = Depends(_editors), db: Session = Depends(get_db)):
    booking = booking_service.get_booking(db, booking_id)
    claim = insurance.upsert(db, booking, body.model_dump(exclude_unset=True), staff)
    db.commit()
    return insurance.to_dict(db, claim)


@router.delete("/bookings/{booking_id}/insurance-claim")
def delete_claim(booking_id: str, staff: User = Depends(_editors), db: Session = Depends(get_db)):
    insurance.delete(db, booking_service.get_booking(db, booking_id), staff)
    db.commit()
    return {"deleted": True}


@router.get("/insurance-claims")
def list_claims(wanted: str | None = Query(default=None, alias="status"), staff: User = Depends(require_permission("invoices.view")),
                db: Session = Depends(get_db)):
    """Cashless claims the insurer still owes on (or, with ?status=, claims in that state)."""
    return insurance.receivables(db, wanted)


@router.post("/insurance-claims/{claim_id}/payments")
def insurer_payment(claim_id: str, body: InsurerPaymentIn, staff: User = Depends(require_permission("invoices.manage")),
                    db: Session = Depends(get_db)):
    claim = _claim(db, claim_id)
    insurance.record_payment(db, claim, body.amount, body.reference, body.request_id, staff)
    db.commit()
    return insurance.to_dict(db, claim)


@router.post("/insurance-claims/{claim_id}/close-short")
def close_short(claim_id: str, body: InsuranceShortIn, owner: User = Depends(require_permission("credit.approve")),
                db: Session = Depends(get_db)):
    claim = _claim(db, claim_id)
    insurance.close_short(db, claim, body.action, body.reason, owner)
    db.commit()
    return insurance.to_dict(db, claim)
