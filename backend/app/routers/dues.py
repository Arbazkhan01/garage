"""Owner decisions on udhaar requests (credit.approve) and the Baaki khata."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, require_permission
from ..permissions import has_permission
from ..models import DueApproval, Invoice, User
from ..schemas import DueDecisionIn, DueRejectIn
from ..services import dues
from ..utils import serialize

router = APIRouter(prefix="/api", tags=["dues"])
_owner = require_permission(dues.CREDIT)


def approval_row(approval: DueApproval, invoice: Invoice | None) -> dict:
    data = serialize(approval)
    if invoice:
        data.update(invoiceNumber=invoice.invoice_number, customerName=invoice.customer_name,
                    customerPhone=invoice.customer_phone, invoiceTotal=invoice.total)
    return data


@router.get("/dues")
def baaki_khata(user: User = Depends(require_permission("invoices.view")), db: Session = Depends(get_db)):
    """Baaki khata: who owes what on approved udhaar."""
    return dues.open_dues(db)


@router.get("/due-approvals")
def list_approvals(wanted: str | None = Query(default=None, alias="status"), owner: User = Depends(_owner),
                   db: Session = Depends(get_db)):
    q = select(DueApproval, Invoice).join(Invoice, Invoice.id == DueApproval.invoice_id).order_by(DueApproval.created_at.desc())
    if wanted:
        q = q.where(DueApproval.status == wanted)
    return [approval_row(a, inv) for a, inv in db.execute(q.limit(200))]


def _get(db: Session, approval_id: str) -> DueApproval:
    approval = db.get(DueApproval, approval_id)
    if approval is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Udhaar request not found")
    return approval


@router.get("/due-approvals/{approval_id}")
def get_approval(approval_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The owner, or whoever asked (so the counter can wait for the decision)."""
    approval = db.get(DueApproval, approval_id)
    if approval is None or not (has_permission(user, dues.CREDIT) or approval.requested_by_id == user.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Udhaar request not found")
    return approval_row(approval, db.get(Invoice, approval.invoice_id))


@router.post("/due-approvals/{approval_id}/approve")
def approve(approval_id: str, body: DueDecisionIn, owner: User = Depends(_owner), db: Session = Depends(get_db)):
    approval = dues.approve(db, _get(db, approval_id), owner, body.note)
    db.commit()
    return approval_row(approval, db.get(Invoice, approval.invoice_id))


@router.post("/due-approvals/{approval_id}/reject")
def reject(approval_id: str, body: DueRejectIn, owner: User = Depends(_owner), db: Session = Depends(get_db)):
    approval = dues.reject(db, _get(db, approval_id), owner, body.reason)
    db.commit()
    return approval_row(approval, db.get(Invoice, approval.invoice_id))
