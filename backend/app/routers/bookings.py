import secrets
from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..access import booking_scope, can_view_booking, forbid, owns_booking, technician_for_user
from ..config import GST_RATE
from ..database import get_db
from ..deps import get_current_user, get_optional_user, require_permission, require_technician_or
from ..ratelimit import rate_limit
from ..models import Booking, Inspection, Invoice, JobCard, Quotation, Technician, User
from ..permissions import CUSTOMER, has_permission
from ..schemas import (
    AdvanceIn,
    AdvanceOverrideIn,
    AssignIn,
    BookingCreateIn,
    CancelIn,
    CheckInIn,
    InspectionIn,
    QuotationIn,
    QuotationRespondIn,
    StatusUpdateIn,
)
from ..services import bookings as booking_service
from ..services import advances as advance_rules
from ..services import dues, insurance
from ..services import invoices as invoice_service
from ..services import jobcards, quotation_pdf
from ..services.common import ServiceError, js_round, log_action, new_id, notify_admins, notify_user
from ..services.state_machine import allowed_transitions, is_known_status, normalize_status
from ..utils import serialize, serialize_many

router = APIRouter(prefix="/api/bookings", tags=["bookings"])


def _load(db: Session, user: User, booking_id: str) -> Booking:
    booking = booking_service.get_booking(db, booking_id)
    if not can_view_booking(db, user, booking):
        raise forbid()
    return booking


def _can_see_invoice(user: User, booking: Booking) -> bool:
    return has_permission(user, "invoices.view") or (user.role == CUSTOMER and owns_booking(user, booking))


# Technicians work their own bookings; back office needs one of these to move a booking along.
_WORKFLOW = ("bookings.manage", "jobcards.manage")


# ------------------------------------------------------------------ availability / create
@router.get("/availability", dependencies=[Depends(rate_limit("availability", 120, 60))])
def slot_availability(date_: str = Query(alias="date", pattern=r"^\d{4}-\d{2}-\d{2}$"), slots: str = Query(description="Comma-separated time slots"), db: Session = Depends(get_db)):
    result = {}
    for slot in [s.strip() for s in slots.split(",") if s.strip()]:
        cap = booking_service.bay_capacity(db, date_, slot)
        result[slot] = {"availableCount": cap["availableCount"], "isFull": cap["isFull"]}
    return result


@router.post("", status_code=status.HTTP_201_CREATED, dependencies=[Depends(rate_limit("create-booking", 10, 3600))])
def create_booking(body: BookingCreateIn, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    """Guests may book (public booking form); a logged-in customer's booking is linked to their account."""
    if body.service_date < date.today().isoformat():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "Service date cannot be in the past")
    booking = booking_service.create_booking(db, body, user if user and user.role == "customer" else None)
    owing = dues.open_dues_for(db, booking.customer_phone, booking.customer_email)
    if owing:
        late = ", overdue" if owing["overdue"] else ""
        notify_admins(db, "Booking from a customer who owes money",
                      f"Booking from a customer who owes ₹{owing['totalDue']:,} (oldest promise {owing['oldestPromiseDate']}{late}): "
                      f"{booking.customer_name} just booked {booking.id}. The old dues must be paid before the next car goes.",
                      "warning", "/admin", permission="bookings.manage")
    db.commit()
    return serialize(booking)


@router.get("")
def list_bookings(
    status_: str | None = Query(default=None, alias="status"),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = select(Booking).order_by(Booking.created_at.desc())
    scope = booking_scope(db, user)
    if scope is not None:
        q = q.where(scope)
    if status_:
        q = q.where(Booking.status == normalize_status(status_))
    rows = list(db.scalars(q))
    out = serialize_many(rows)
    advances = dues.advance_by_booking(db, [b.id for b in rows])
    owed = dues.due_by_customer(db) if user.role != CUSTOMER else {}
    waived = dues.waived_by_customer(db) if user.role != CUSTOMER else {}
    for data, b in zip(out, rows):
        data["advancePaid"] = advances.get(b.id, 0)
        if user.role != CUSTOMER:
            key = dues.customer_key(b.customer_phone, b.customer_email)
            data["customerDue"] = owed.get(key, 0)
            data["customerWaived"] = waived.get(key, 0)
            started = b.work_started_at is not None or normalize_status(b.status) in ("CANCELLED", "COMPLETED")
            data["advanceMissing"] = 0 if started else advance_rules.requirement(db, b)["missing"]
    return out


@router.get("/{booking_id}")
def get_booking(booking_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = _load(db, user, booking_id)
    data = serialize(booking)
    data["allowedTransitions"] = allowed_transitions(booking.status)
    data["advancePaid"] = dues.advance_by_booking(db, [booking.id]).get(booking.id, 0)
    req = advance_rules.requirement(db, booking)
    data["advanceRequirement"] = advance_rules.for_customer(req) if user.role == CUSTOMER else req
    claim = insurance.to_dict(db, insurance.for_booking(db, booking.id), for_customer=user.role == CUSTOMER)
    if claim:
        data["insuranceClaim"] = claim
    return data


@router.post("/{booking_id}/advance-override")
def advance_override(booking_id: str, body: AdvanceOverrideIn, owner: User = Depends(require_permission("credit.approve")),
                     db: Session = Depends(get_db)):
    """Owner: let work start without the required advance (Part 3)."""
    booking = booking_service.get_booking(db, booking_id)
    req = advance_rules.override(db, booking, body.reason, owner)
    db.commit()
    return req


# What anyone holding a booking id may see. Allow-list: new booking columns stay private by default.
_PUBLIC_TRACKING_FIELDS = (
    "id", "vehicleBrand", "vehicleModel", "vehicleVariant", "serviceName", "serviceDate", "serviceTime",
    "status", "bayNumber", "deliveryTimestamp", "estimatedCompletion", "pickupDrop",
)


def _mask_reg(reg: str | None) -> str | None:
    """'MH 12 AB 1234' -> '•••• 1234': enough for the owner to recognise, useless to anyone else."""
    if not reg:
        return None
    tail = reg.replace(" ", "")[-4:]
    return f"•••• {tail}"


@router.get("/{booking_id}/tracking", dependencies=[Depends(rate_limit("tracking", 60, 60))])
def public_tracking(booking_id: str, user: User | None = Depends(get_optional_user), db: Session = Depends(get_db)):
    """Live tracker (the frontend's /service/:id page).

    The owner, admins and the assigned technician get the full booking with inspection and quotation.
    Anyone else holding the id (guests, other customers) gets only progress: no owner name, contact
    details, prices, notes, inspection or quotation, and a masked reg number (`restricted: true`).
    The invoice is only ever returned to the owner or an admin."""
    booking = booking_service.get_booking(db, booking_id)
    full = user is not None and can_view_booking(db, user, booking)

    technician = None
    if booking.technician_id:
        tech = db.get(Technician, booking.technician_id)
        if tech:
            technician = {k: v for k, v in serialize(tech).items() if k in ("id", "name", "role", "specialization", "rating", "avatar", "experienceYears")}

    if not full:
        everything = serialize(booking)
        data = {k: everything[k] for k in _PUBLIC_TRACKING_FIELDS if k in everything}
        masked = _mask_reg(booking.vehicle_reg_number)
        if masked:
            data["vehicleRegNumber"] = masked
        return {
            "booking": data,
            "inspection": None,
            "quotation": None,
            "technician": technician,
            "invoice": None,
            "allowedTransitions": [],
            "restricted": True,
        }

    data = serialize(booking)
    for private in ("customerPhone", "customerEmail", "customerAddress", "userId", "pickupAddress"):
        data.pop(private, None)
    inspection = db.scalar(select(Inspection).where(Inspection.booking_id == booking.id))
    quotation = db.scalar(select(Quotation).where(Quotation.booking_id == booking.id))

    invoice = None
    if _can_see_invoice(user, booking):
        inv = db.scalar(select(Invoice).where(Invoice.booking_id == booking.id, Invoice.payment_status != "void"))
        invoice = serialize(inv) if inv else None
    claim = insurance.to_dict(db, insurance.for_booking(db, booking.id), for_customer=user.role == CUSTOMER)
    if claim:
        data["insuranceClaim"] = claim
        if invoice:
            invoice["insuranceClaim"] = claim
    req = advance_rules.requirement(db, booking)
    data["advanceRequirement"] = advance_rules.for_customer(req) if user.role == CUSTOMER else req

    return {
        "booking": data,
        "inspection": serialize(inspection) if inspection else None,
        "quotation": serialize(quotation) if quotation else None,
        "technician": technician,
        "invoice": invoice,
        "allowedTransitions": allowed_transitions(booking.status),
        "restricted": False,
    }


# ------------------------------------------------------------------ workflow actions
@router.post("/{booking_id}/check-in")
def check_in(booking_id: str, body: CheckInIn, admin: User = Depends(require_permission("bookings.manage")), db: Session = Depends(get_db)):
    booking = booking_service.get_booking(db, booking_id)
    booking, jc = booking_service.check_in(db, booking, body.technician_id, body.bay_number)
    db.commit()
    return {"booking": serialize(booking), "jobCard": serialize(jc)}


@router.post("/{booking_id}/assign")
def assign(booking_id: str, body: AssignIn, admin: User = Depends(require_permission("bookings.manage")), db: Session = Depends(get_db)):
    booking = booking_service.get_booking(db, booking_id)
    if body.technician_id:
        booking.technician_id = body.technician_id
        jc = db.scalar(select(JobCard).where(JobCard.booking_id == booking.id))
        if jc:
            from ..models import Technician

            tech = db.get(Technician, body.technician_id)
            if tech is None:
                raise ServiceError("Technician not found", 404)
            old = jc.assigned_technician_id
            jc.assigned_technician_id, jc.assigned_technician_name = tech.id, tech.name
            db.flush()
            jobcards._refresh_technician_load(db, old)
            jobcards._refresh_technician_load(db, tech.id)
    if body.bay_number:
        booking_service.ensure_bay_in_use(db, body.bay_number)
        booking.bay_number = body.bay_number
    log_action(db, admin.role, admin.name, "ASSIGN_BOOKING", f"Booking {booking.id}: technician={body.technician_id}, bay={body.bay_number}", user_id=admin.id, entity="Booking", entity_id=booking.id)
    db.commit()
    return serialize(booking)


@router.patch("/{booking_id}/status")
def update_status(booking_id: str, body: StatusUpdateIn, staff: User = Depends(require_technician_or(*_WORKFLOW)), db: Session = Depends(get_db)):
    if not is_known_status(body.status):
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Unknown status '{body.status}'")
    booking = booking_service.get_booking(db, booking_id)
    if not can_view_booking(db, staff, booking):
        raise forbid()
    new = normalize_status(body.status)

    jc = db.scalar(select(JobCard).where(JobCard.booking_id == booking.id))
    if jc is None:
        booking_service.update_status_without_job_card(db, booking, new, body.estimated_completion)
    else:
        from ..services.state_machine import can_transition

        if not can_transition(booking.status, new):
            raise ServiceError(f"Invalid transition: {normalize_status(booking.status)} -> {new}", 409)
        if new == "CANCELLED":
            jobcards.cancel_job(db, jc, body.note, staff.name)
        elif new in ("COMPLETED", "OUT_FOR_DELIVERY"):
            raise ServiceError("Use POST /api/job-cards/{id}/deliver to dispatch or complete a delivery", 409)
        else:
            jobcards.update_status(db, jc, new, body.note, actor=staff.name)
        if body.estimated_completion:
            booking.estimated_completion = body.estimated_completion
    db.commit()
    return serialize(booking)


@router.post("/{booking_id}/cancel")
def cancel(booking_id: str, body: CancelIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = booking_service.get_booking(db, booking_id)
    if not (has_permission(user, "bookings.manage") or (user.role == CUSTOMER and owns_booking(user, booking))):
        raise forbid()
    jc = db.scalar(select(JobCard).where(JobCard.booking_id == booking.id))
    if jc:
        jobcards.cancel_job(db, jc, body.reason, user.name)
    else:
        booking_service.update_status_without_job_card(db, booking, "CANCELLED", None)
        log_action(db, user.role, user.name, "CANCEL_BOOKING", f"Booking {booking.id} cancelled. Reason: {body.reason or 'N/A'}", user_id=user.id, entity="Booking", entity_id=booking.id)
    db.commit()
    return serialize(booking)


# ------------------------------------------------------------------ inspection report
@router.get("/{booking_id}/inspection")
def get_inspection(booking_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = _load(db, user, booking_id)
    report = db.scalar(select(Inspection).where(Inspection.booking_id == booking.id))
    if report is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No inspection report for this booking yet")
    return serialize(report)


@router.put("/{booking_id}/inspection")
def save_inspection(booking_id: str, body: InspectionIn, staff: User = Depends(require_technician_or(*_WORKFLOW)), db: Session = Depends(get_db)):
    booking = _load(db, staff, booking_id)
    required = {"engine", "brakes", "tyres", "battery", "suspension", "ac"}
    missing = required - set(body.categories)
    if missing:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, f"Missing inspection categories: {', '.join(sorted(missing))}")

    report = db.scalar(select(Inspection).where(Inspection.booking_id == booking.id))
    if report is None:
        report = Inspection(id=new_id("INSP"), booking_id=booking.id)
        db.add(report)
    tech = technician_for_user(db, staff)
    report.technician_id = body.technician_id or (tech.id if tech else "")
    report.technician_name = body.technician_name or (tech.name if tech else staff.name)
    report.vehicle_reg = body.vehicle_reg or booking.vehicle_reg_number or ""
    report.vehicle_name = body.vehicle_name or f"{booking.vehicle_brand} {booking.vehicle_model}"
    report.odometer = body.odometer
    report.date = body.date or date.today().isoformat()
    report.categories = body.categories
    report.overall_health_score = body.overall_health_score
    report.technician_notes = body.technician_notes
    report.recommendations = body.recommendations

    jc = db.scalar(select(JobCard).where(JobCard.booking_id == booking.id))
    if jc:
        jc.inspection_id = report.id
    db.commit()
    return serialize(report)


# ------------------------------------------------------------------ quotation
@router.get("/{booking_id}/quotation")
def get_quotation(booking_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = _load(db, user, booking_id)
    quote = db.scalar(select(Quotation).where(Quotation.booking_id == booking.id))
    if quote is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No quotation for this booking yet")
    return serialize(quote)


def _quote_for(db: Session, user: User, booking_id: str) -> Quotation:
    booking = _load(db, user, booking_id)
    quote = db.scalar(select(Quotation).where(Quotation.booking_id == booking.id))
    if quote is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No quotation for this booking yet")
    return quote


@router.get("/{booking_id}/quotation/pdf")
def quotation_pdf_file(booking_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return quotation_pdf.response(db, _quote_for(db, user, booking_id), "attachment")


@router.post("/{booking_id}/quotation/share-link")
def quotation_share_link(booking_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    quote = _quote_for(db, user, booking_id)
    if not quote.share_token:
        quote.share_token = secrets.token_urlsafe(24)
        db.commit()
    return {"token": quote.share_token}


@router.post("/{booking_id}/quotation/share-link/renew")
def renew_quotation_share_link(booking_id: str, staff: User = Depends(require_permission("bookings.manage")), db: Session = Depends(get_db)):
    """A fresh quotation link; the old one stops working."""
    quote = _quote_for(db, staff, booking_id)
    quote.share_token = secrets.token_urlsafe(24)
    log_action(db, staff.role, staff.name, "RENEW_QUOTATION_LINK", f"New share link for quotation {quote.quotation_number}",
               user_id=staff.id, entity="Quotation", entity_id=quote.id)
    db.commit()
    return {"token": quote.share_token}


@router.put("/{booking_id}/quotation")
def save_quotation(booking_id: str, body: QuotationIn, staff: User = Depends(require_technician_or(*_WORKFLOW)), db: Session = Depends(get_db)):
    booking = _load(db, staff, booking_id)
    quote = db.scalar(select(Quotation).where(Quotation.booking_id == booking.id))
    if quote is not None and quote.status == "approved":
        raise HTTPException(status.HTTP_409_CONFLICT, "An approved quotation cannot be modified")
    if quote is None:
        quote = Quotation(
            id=new_id("QT"),
            booking_id=booking.id,
            quotation_number=f"QTN-{booking.id.replace('TORQX-', '')}",
        )
        db.add(quote)

    items = [{**i.model_dump(), "id": i.id or new_id("q")} for i in body.items]
    subtotal = sum(i["cost"] for i in items)
    gst = js_round(subtotal * GST_RATE)
    quote.items, quote.subtotal, quote.gst, quote.total = items, subtotal, gst, subtotal + gst
    quote.date = date.today().isoformat()
    quote.status = "pending"
    quote.customer_notes = body.customer_notes

    jc = db.scalar(select(JobCard).where(JobCard.booking_id == booking.id))
    if jc:
        jc.quotation_id = quote.id
        jc.approval_status = "PENDING"
        jobcards.update_status(db, jc, "APPROVAL_PENDING", "Quotation sent to customer for approval.", actor=staff.name)
    else:
        booking.status = "APPROVAL_PENDING"
    notify_user(
        db, booking.user_id or booking.customer_email, "Quotation Ready for Approval",
        f"A quotation of ₹{quote.total:,} is ready for booking #{booking.id}. Please review and approve.",
        "warning", f"/service/{booking.id}",
    )
    db.commit()
    return serialize(quote)


@router.post("/{booking_id}/quotation/respond")
def respond_quotation(booking_id: str, body: QuotationRespondIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = booking_service.get_booking(db, booking_id)
    if not (has_permission(user, "bookings.manage") or (user.role == CUSTOMER and owns_booking(user, booking))):
        raise forbid()
    quote = db.scalar(select(Quotation).where(Quotation.booking_id == booking.id))
    if quote is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No quotation for this booking")
    if quote.status == "approved":
        raise HTTPException(status.HTTP_409_CONFLICT, "Quotation is already approved")

    quote.status = body.status
    if body.customer_notes:
        quote.customer_notes = body.customer_notes

    jc = db.scalar(select(JobCard).where(JobCard.booking_id == booking.id))
    advance_needed = None
    if body.status == "approved":
        db.flush()  # the approved quotation sets the advance base
        if jc:
            jc.approval_status = "APPROVED"
        req = advance_rules.requirement(db, booking)
        if booking.work_started_at is None and not req["canStart"]:
            # Approved, but work waits for the advance (Part 3): staff press "Next stage" once it is in.
            advance_needed = req
            notify_user(db, booking.customer_email, "Advance needed to start work",
                        f"Your quotation is approved. Please pay ₹{req['missing'] + req['oldDuesTotal']:,} so we can start work "
                        f"on booking #{booking.id}.", "warning", f"/service/{booking.id}")
            notify_admins(db, "Quotation approved: advance needed",
                          f"Booking #{booking.id}: collect ₹{req['missing']:,} advance"
                          + (f" and ₹{req['oldDuesTotal']:,} old dues" if req["oldDuesTotal"] else "") + " before work starts.",
                          "warning", "/admin", permission="bookings.manage")
        else:
            if jc:
                jobcards.update_status(db, jc, "WORK_IN_PROGRESS", "Quotation approved by customer", actor=user.name)
            else:
                advance_rules.mark_work_started(db, booking)
                booking.status = "WORK_IN_PROGRESS"
            notify_user(db, booking.technician_id, "Quotation Approved",
                        f"Customer approved the quotation for booking #{booking.id}. Work can begin.", "success")
    elif jc:
        jc.approval_status = "REJECTED" if body.status == "rejected" else "PENDING"
    log_action(db, user.role, user.name, "QUOTATION_RESPONSE", f"Quotation {quote.quotation_number} {body.status}.", user_id=user.id, entity="Quotation", entity_id=quote.id)
    db.commit()
    out = serialize(quote)
    if advance_needed is not None:
        out["advanceNeeded"] = advance_rules.for_customer(advance_needed) if user.role == CUSTOMER else advance_needed
    return out


@router.get("/{booking_id}/invoice")
def booking_invoice(booking_id: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    booking = _load(db, user, booking_id)
    if not _can_see_invoice(user, booking):
        raise forbid()
    invoice = db.scalar(select(Invoice).where(Invoice.booking_id == booking.id, Invoice.payment_status != "void"))
    if invoice is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "No invoice for this booking yet")
    return serialize(invoice)


@router.post("/{booking_id}/advance", status_code=status.HTTP_201_CREATED)
def record_advance(booking_id: str, body: AdvanceIn, staff: User = Depends(require_permission("invoices.manage")),
                   db: Session = Depends(get_db)):
    """Money taken at the counter before the bill exists; applied to the invoice when it is made."""
    booking = booking_service.get_booking(db, booking_id)
    payment = invoice_service.record_prebill(db, booking, body.method, body.amount, body.transaction_id, staff.name, gateway="counter")
    db.commit()
    return serialize(payment)
