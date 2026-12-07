"""Bill letterhead, footer and GSTIN settings, and the public bill link."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_permission
from ..models import Invoice, JobCard, Quotation, User
from ..ratelimit import rate_limit
from ..schemas import BillImageIn, BillSettingsIn
from ..services import bill_pdf, bill_settings, job_card_pdf, quotation_pdf

router = APIRouter(prefix="/api", tags=["bills"])


@router.get("/bill-settings")
def get_bill_settings(staff: User = Depends(require_permission("invoices.view", "bills.setup")), db: Session = Depends(get_db)):
    return bill_settings.get(db)


@router.put("/bill-settings")
def put_bill_settings(body: BillSettingsIn, owner: User = Depends(require_permission("bills.setup")), db: Session = Depends(get_db)):
    saved = bill_settings.save(db, body, owner)
    db.commit()
    return saved


@router.put("/bill-settings/images/{kind}")
def put_bill_image(kind: str, body: BillImageIn, owner: User = Depends(require_permission("bills.setup")), db: Session = Depends(get_db)):
    """Upload the company's signature or stamp (PNG/JPG); it is printed above the signatory line."""
    saved = bill_settings.save_image(db, kind, body.image, owner)
    db.commit()
    return saved


@router.delete("/bill-settings/images/{kind}")
def delete_bill_image(kind: str, owner: User = Depends(require_permission("bills.setup")), db: Session = Depends(get_db)):
    saved = bill_settings.delete_image(db, kind, owner)
    db.commit()
    return saved


@router.get("/bills/{token}", dependencies=[Depends(rate_limit("bill-link", 30, 60))])
def public_bill(token: str, db: Session = Depends(get_db)):
    """The bill PDF for whoever holds the secret link (sent to the customer on WhatsApp). No login."""
    inv = db.scalar(select(Invoice).where(Invoice.share_token == token)) if len(token) >= 20 else None
    if inv is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Bill not found")
    res = bill_pdf.response(db, inv, "inline")
    res.headers["Cache-Control"] = "no-store"
    res.headers["X-Robots-Tag"] = "noindex"
    return res


@router.get("/job-card-receipts/{token}", dependencies=[Depends(rate_limit("job-card-link", 30, 60))])
def public_job_card_receipt(token: str, db: Session = Depends(get_db)):
    """The job card receipt PDF for whoever holds the secret link. No login."""
    jc = db.scalar(select(JobCard).where(JobCard.share_token == token)) if len(token) >= 20 else None
    if jc is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Receipt not found")
    res = job_card_pdf.response(db, jc, "inline")
    res.headers["Cache-Control"] = "no-store"
    res.headers["X-Robots-Tag"] = "noindex"
    return res


@router.get("/quotations/{token}", dependencies=[Depends(rate_limit("quotation-link", 30, 60))])
def public_quotation(token: str, db: Session = Depends(get_db)):
    """The quotation PDF for whoever holds the secret link. No login."""
    quote = db.scalar(select(Quotation).where(Quotation.share_token == token)) if len(token) >= 20 else None
    if quote is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Quotation not found")
    res = quotation_pdf.response(db, quote, "inline")
    res.headers["Cache-Control"] = "no-store"
    res.headers["X-Robots-Tag"] = "noindex"
    return res
