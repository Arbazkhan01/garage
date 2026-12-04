"""Owner decisions on credit requests (credit.approve) and the Dues list."""
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import get_current_user, require_permission
from ..permissions import has_permission
from ..models import DueApproval, Invoice, User
from ..schemas import DueDecisionIn, DueRejectIn, ReminderSentIn
from ..services import common, dues, reminders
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
def dues_list(user: User = Depends(require_permission("invoices.view")), db: Session = Depends(get_db)):
    """Dues list: who owes what on approved credit, with each bill's latest reminder."""
    rows = dues.open_dues(db)
    last = reminders.last_by_invoice(db, [i["invoiceId"] for c in rows for i in c["invoices"]])
    for c in rows:
        for i in c["invoices"]:
            i["lastReminder"] = last.get(i["invoiceId"])
    return rows


@router.get("/dues/reminders/today")
def remind_today(staff: User = Depends(require_permission("invoices.manage")), db: Session = Depends(get_db)):
    """Customers to remind today on WhatsApp, with the message ready to send."""
    return reminders.today_list(db, common.ist_today())


@router.post("/dues/reminders")
def reminder_sent(body: ReminderSentIn, staff: User = Depends(require_permission("invoices.manage")), db: Session = Depends(get_db)):
    added = reminders.mark_sent(db, body.customer_key, body.stage, staff)
    db.commit()
    return {"added": added}


@router.get("/dues/call-list")
def call_personally(staff: User = Depends(require_permission("invoices.manage")), db: Session = Depends(get_db)):
    """Customers who got the final reminder twice and still owe: call them yourself."""
    return reminders.call_list(db, common.ist_today())


@router.get("/due-approvals")
def list_approvals(wanted: str | None = Query(default=None, alias="status"), owner: User = Depends(_owner),
                   db: Session = Depends(get_db)):
    q = select(DueApproval, Invoice).join(Invoice, Invoice.id == DueApproval.invoice_id).order_by(DueApproval.created_at.desc())
    if wanted:
        q = q.where(DueApproval.status == wanted)
    out = []
    for a, inv in db.execute(q.limit(200)):
        row = approval_row(a, inv)
        if a.status == "pending" and inv is not None:
            # The owner sees what this customer already owes on bills whose car has left.
            past = dues.past_dues(db, inv)
            row["customerOpenDues"] = {
                "total": sum(p["remaining"] for p in past),
                "oldestPromiseDate": min((p["promiseDate"] for p in past if p["promiseDate"]), default=None),
                "daysLate": max((p["daysLate"] for p in past), default=0),
            } if past else None
        out.append(row)
    return out


def _get(db: Session, approval_id: str) -> DueApproval:
    approval = db.get(DueApproval, approval_id)
    if approval is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Credit request not found")
    return approval


@router.get("/due-approvals/{approval_id}")
def get_approval(approval_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The owner, or whoever asked (so the counter can wait for the decision)."""
    approval = db.get(DueApproval, approval_id)
    if approval is None or not (has_permission(user, dues.CREDIT) or approval.requested_by_id == user.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Credit request not found")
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
