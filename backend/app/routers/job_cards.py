import secrets

from fastapi import APIRouter, Depends, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..access import can_modify_job_card, can_view_job_card, forbid, job_card_scope
from ..database import get_db
from ..deps import get_current_user, require_permission, require_technician_or
from ..models import JobCard, QualityCheck, User
from ..permissions import CUSTOMER, VIEW_JOB_CARDS, has_permission
from ..schemas import (
    AdditionalWorkIn,
    AdditionalWorkRespondIn,
    CancelIn,
    CompleteIn,
    DeliverIn,
    DiagnosisIn,
    JobLabourIn,
    JobPartIn,
    JobStatusIn,
    PhotoIn,
    QualityCheckIn,
)
from ..services import dues, job_card_pdf, jobcards
from ..services.common import ServiceError, log_action
from ..services.state_machine import can_transition, is_known_status, normalize_status
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api/job-cards", tags=["job-cards"])


def _get(db: Session, user: User, ref: str) -> JobCard:
    jc = jobcards.get_job_card(db, ref)
    if not can_view_job_card(db, user, jc):
        raise forbid()
    return jc


def _tech_can_modify(db: Session, user: User, jc: JobCard) -> None:
    """Back office with jobcards.manage may modify any job; technicians only the ones assigned to them."""
    if not can_modify_job_card(db, user, jc):
        raise forbid()


# Gate for job-card work: technicians (then limited to their own jobs) or back office with jobcards.manage.
_worker = require_technician_or("jobcards.manage")


@router.get("")
def list_job_cards(
    job_status: str | None = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = select(JobCard).order_by(JobCard.created_at.desc())
    scope = job_card_scope(db, user)
    if scope is not None:
        q = q.where(scope)
    if job_status:
        q = q.where(JobCard.job_status == normalize_status(job_status))
    return serialize_many(db.scalars(q))


@router.get("/{ref}")
def get_job_card(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return serialize(_get(db, user, ref))


@router.get("/{ref}/pdf")
def job_card_pdf_download(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The customer's vehicle receipt as a PDF (anyone who may see the job card)."""
    return job_card_pdf.response(db, _get(db, user, ref), "attachment")


@router.post("/{ref}/share-link")
def job_card_share_link(ref: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    jc = _get(db, user, ref)
    if not jc.share_token:
        jc.share_token = secrets.token_urlsafe(24)
        db.commit()
    return {"token": jc.share_token}


@router.post("/{ref}/share-link/renew")
def renew_job_card_share_link(ref: str, staff: User = Depends(require_permission("jobcards.manage")), db: Session = Depends(get_db)):
    """A fresh receipt link; the old one stops working."""
    jc = _get(db, staff, ref)
    jc.share_token = secrets.token_urlsafe(24)
    log_action(db, staff.role, staff.name, "RENEW_JOB_CARD_LINK", f"New share link for job card {jc.job_card_number}",
               user_id=staff.id, entity="JobCard", entity_id=jc.id)
    db.commit()
    return {"token": jc.share_token}


@router.get("/{ref}/quality-checks")
def quality_checks(ref: str, staff: User = Depends(require_technician_or(*VIEW_JOB_CARDS)), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    return serialize_many(db.scalars(select(QualityCheck).where(QualityCheck.job_card_id == jc.id).order_by(QualityCheck.timestamp.desc())))


@router.post("/{ref}/status")
def set_status(ref: str, body: JobStatusIn, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    if not is_known_status(body.status) and body.status.upper() != "OPEN":
        raise ServiceError(f"Unknown status '{body.status}'", 422)
    new = normalize_status(body.status)
    if not can_transition(jc.job_status, new):
        raise ServiceError(f"Invalid transition: {normalize_status(jc.job_status)} -> {new}", 409)
    if new == "CANCELLED":
        jobcards.cancel_job(db, jc, body.note, staff.name)
    elif new in ("COMPLETED", "OUT_FOR_DELIVERY"):
        raise ServiceError("Use POST /api/job-cards/{id}/deliver to dispatch or complete a delivery", 409)
    else:
        jobcards.update_status(db, jc, new, body.note, actor=staff.name)
    db.commit()
    return serialize(jc)


@router.post("/{ref}/complete")
def complete(ref: str, body: CompleteIn, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    if jc.job_status in ("COMPLETED", "CANCELLED", "READY_FOR_DELIVERY", "OUT_FOR_DELIVERY"):
        raise ServiceError(f"Job is already {jc.job_status}", 409)
    jobcards.complete_job(db, jc, body.notes)
    db.commit()
    return serialize(jc)


@router.post("/{ref}/parts", status_code=status.HTTP_201_CREATED)
def add_part(ref: str, body: JobPartIn, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    jobcards.add_part(db, jc, body.inventory_part_id, body.quantity, body.unit_price)
    db.commit()
    return serialize(jc)


@router.delete("/{ref}/parts/{part_item_id}")
def remove_part(ref: str, part_item_id: str, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    jobcards.remove_part(db, jc, part_item_id)
    db.commit()
    return serialize(jc)


@router.post("/{ref}/labour", status_code=status.HTTP_201_CREATED)
def add_labour(ref: str, body: JobLabourIn, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    jobcards.add_labour(jc, body.description, body.hours, body.rate_per_hour)
    db.commit()
    return serialize(jc)


@router.post("/{ref}/additional-work", status_code=status.HTTP_201_CREATED)
def request_additional_work(ref: str, body: AdditionalWorkIn, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    jobcards.request_additional_work(db, jc, body.description, body.parts_cost, body.labour_cost)
    db.commit()
    return serialize(jc)


@router.post("/{ref}/additional-work/{work_id}/respond")
def respond_additional_work(
    ref: str, work_id: str, body: AdditionalWorkRespondIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)
):
    """The customer (job owner) or the back office on their behalf approves/rejects extra work."""
    if user.role != CUSTOMER and not has_permission(user, *VIEW_JOB_CARDS):
        raise forbid()
    jc = _get(db, user, ref)
    jobcards.respond_additional_work(db, jc, work_id, body.decision)
    db.commit()
    return serialize(jc)


@router.post("/{ref}/diagnosis")
def add_diagnosis(ref: str, body: DiagnosisIn, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    jobcards.add_diagnosis(jc, body.diagnosis, body.notes)
    db.commit()
    return serialize(jc)


@router.post("/{ref}/photos", status_code=status.HTTP_201_CREATED)
def add_photo(ref: str, body: PhotoIn, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    jobcards.add_photo(jc, body.url)
    db.commit()
    return serialize(jc)


@router.post("/{ref}/quality-check")
def quality_check(ref: str, body: QualityCheckIn, staff: User = Depends(_worker), db: Session = Depends(get_db)):
    jc = _get(db, staff, ref)
    _tech_can_modify(db, staff, jc)
    if jc.job_status not in ("QUALITY_CHECK", "WORK_IN_PROGRESS", "PARTS_RESERVED"):
        raise ServiceError(f"Quality check cannot be submitted while the job is {jc.job_status}", 409)
    passed, invoice = jobcards.submit_quality_check(db, jc, body.inspector_name, body.items, body.notes)
    db.commit()
    return {"passed": passed, "jobCard": serialize(jc), "invoice": serialize(invoice) if invoice else None}


@router.post("/{ref}/deliver")
def deliver(ref: str, body: DeliverIn, admin: User = Depends(require_permission("jobcards.manage")), db: Session = Depends(get_db)):
    jc = _get(db, admin, ref)
    try:
        message = jobcards.deliver_vehicle(db, jc, body.delivery_type, body.driver_name, admin, body.payment, body.approve_due)
    except dues.DueNotCovered:
        db.commit()  # keep the money that was received; the car just can't go yet
        raise
    db.commit()
    return {"message": message, "jobCard": serialize(jc)}


@router.post("/{ref}/cancel")
def cancel(ref: str, body: CancelIn, admin: User = Depends(require_permission("jobcards.manage")), db: Session = Depends(get_db)):
    jc = _get(db, admin, ref)
    jobcards.cancel_job(db, jc, body.reason, admin.name)
    db.commit()
    return serialize(jc)
