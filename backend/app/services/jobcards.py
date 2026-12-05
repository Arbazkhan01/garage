"""Job card workflow (port of frontend/src/services/jobCardService.ts).

Functions mutate the session but never commit; the router commits once per request so a
failure part-way leaves the database untouched.
"""
from datetime import date

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..config import DEFAULT_LABOUR_RATE_PER_HOUR
from ..models import (
    Booking,
    InventoryPart,
    Invoice,
    JobCard,
    QualityCheck,
    ServiceBay,
    ServiceHistory,
    Setting,
    Technician,
    utcnow,
)
from . import advances as advance_rules, dues, inventory, invoices
from ..models import User
from ..permissions import has_permission
from .common import ServiceError, ist_now, inr, log_action, new_id, note_stamp, notify_user
from .state_machine import normalize_status

SERVICE_ADVISOR = "Kunal Singhania (Lead Service Advisor)"
QC_KEYS = ("engine", "brakes", "tyres", "lights", "ac", "fluidLevels", "electrical", "exterior", "interior", "roadTest")


# ------------------------------------------------------------------ lookups
def get_job_card(db: Session, ref: str) -> JobCard:
    jc = db.scalar(
        select(JobCard).where((JobCard.id == ref) | (JobCard.job_card_number == ref) | (JobCard.booking_id == ref))
    )
    if jc is None:
        raise ServiceError("Job Card not found", 404)
    return jc


def _append(items: list, value) -> list:
    return [*items, value]  # new list object so SQLAlchemy notices the JSON change


def _add_note(jc: JobCard, text: str) -> None:
    jc.notes = _append(jc.notes, note_stamp(text))


def _next_job_card_number(db: Session) -> str:
    year = ist_now().year
    count = db.scalar(select(func.count()).select_from(JobCard)) or 0
    number = count + 1
    while db.scalar(select(JobCard.id).where(JobCard.job_card_number == f"TORQX-JC-{year}-{number:05d}")):
        number += 1
    return f"TORQX-JC-{year}-{number:05d}"


# ------------------------------------------------------------------ bay / booking sync
def _find_bay(db: Session, name: str) -> ServiceBay | None:
    lowered = name.lower()
    return db.scalar(select(ServiceBay).where((func.lower(ServiceBay.name) == lowered) | (func.lower(ServiceBay.id) == lowered)))


def occupy_bay(db: Session, bay_name: str, booking_id: str, vehicle_model: str, technician_name: str) -> None:
    bay = _find_bay(db, bay_name)
    if bay:
        bay.status, bay.current_booking_id = "occupied", booking_id
        bay.vehicle_model, bay.technician_name = vehicle_model, technician_name


def release_bay(db: Session, bay_name: str) -> None:
    bay = _find_bay(db, bay_name) if bay_name else None
    if bay:
        bay.status = "empty"
        bay.current_booking_id = bay.vehicle_model = bay.technician_name = None


def sync_booking(db: Session, booking_id: str, status: str, **links) -> None:
    booking = db.get(Booking, booking_id)
    if booking is None:
        return
    if normalize_status(status) == "WORK_IN_PROGRESS":
        advance_rules.mark_work_started(db, booking)  # first start only: needs the advance (Part 3)
    booking.status = normalize_status(status)
    for key, value in links.items():
        if value:
            setattr(booking, key, value)
    booking.updated_at = utcnow()


def _refresh_technician_load(db: Session, technician_id: str) -> None:
    tech = db.get(Technician, technician_id)
    if tech is None:
        return
    db.flush()
    active = db.scalar(
        select(func.count()).select_from(JobCard).where(
            JobCard.assigned_technician_id == technician_id,
            JobCard.job_status.not_in(("COMPLETED", "CANCELLED")),
        )
    )
    tech.active_jobs = active or 0
    if tech.status != "off_duty":
        tech.status = "busy" if tech.active_jobs else "available"


def _mark_work_done(jc: JobCard) -> None:
    """Record when the technician's work ended (first time only; delivery later doesn't move it)."""
    if jc.work_completed_at is None:
        jc.work_completed_at = utcnow()


# ------------------------------------------------------------------ workflow
def create_from_booking(db: Session, booking: Booking, technician_id: str, technician_name: str, bay_number: str) -> JobCard:
    existing = db.scalar(select(JobCard).where(JobCard.booking_id == booking.id))
    if existing:
        return existing

    vehicle_km = 0
    jc = JobCard(
        id=new_id("JC"),
        job_card_number=_next_job_card_number(db),
        booking_id=booking.id,
        customer_name=booking.customer_name,
        customer_phone=booking.customer_phone,
        customer_email=booking.customer_email,
        customer_address=booking.customer_address or "Pune, Maharashtra",
        vehicle_brand=booking.vehicle_brand,
        vehicle_model=booking.vehicle_model,
        vehicle_variant=booking.vehicle_variant,
        vehicle_reg_number=booking.vehicle_reg_number or "",
        service_advisor=SERVICE_ADVISOR,
        assigned_technician_id=technician_id,
        assigned_technician_name=technician_name,
        service_bay=bay_number,
        check_in_date=ist_now().strftime("%d/%m/%Y %I:%M %p"),
        expected_delivery_date=f"{booking.service_date} 06:30 PM",
        current_km=vehicle_km,
        customer_complaint=booking.additional_notes or "Scheduled periodic maintenance and mechanical audit.",
        technician_diagnosis="Pending initial 60-point electronic OBD-II diagnostic scan.",
        work_required=[booking.service_name, *[f"Addon Package: {a}" for a in (booking.addon_ids or [])]],
        parts_required=[],
        labour=[{
            "id": new_id("lab"),
            "description": f"{booking.service_name} Execution & Dynamic Calibration",
            "hours": 2.5,
            "ratePerHour": DEFAULT_LABOUR_RATE_PER_HOUR,
            "total": int(2.5 * DEFAULT_LABOUR_RATE_PER_HOUR),
        }],
        additional_work=[],
        approval_status="NOT_REQUIRED",
        payment_status="PENDING",
        job_status="VEHICLE_RECEIVED",
        notes=[note_stamp(f"Vehicle checked in. Job Card generated from Booking #{booking.id}")],
        photos=[],
    )
    db.add(jc)
    sync_booking(db, booking.id, "VEHICLE_RECEIVED", job_card_id=jc.id, job_card_number=jc.job_card_number,
                 bay_number=bay_number, technician_id=technician_id)
    occupy_bay(db, bay_number, booking.id, f"{booking.vehicle_brand} {booking.vehicle_model}", technician_name)
    log_action(
        db, "admin", "Workshop Manager", "CHECK_IN_VEHICLE",
        f"Vehicle checked in: {booking.vehicle_brand} {booking.vehicle_model} ({booking.vehicle_reg_number}). "
        f"Job Card #{jc.job_card_number} created in {bay_number}.",
        entity="JobCard", entity_id=jc.id,
    )
    notify_user(
        db, booking.user_id, "Vehicle Received at Garage",
        f"Your {booking.vehicle_brand} {booking.vehicle_model} has checked in. Job Card #{jc.job_card_number} opened. Assigned to {bay_number}.",
        "info", f"/service/{booking.id}",
    )
    db.flush()
    _refresh_technician_load(db, technician_id)
    return jc


def update_status(db: Session, jc: JobCard, status: str, note: str | None = None, actor: str = "TORQX State Machine") -> JobCard:
    previous = jc.job_status
    norm = normalize_status(status)
    jc.job_status = norm
    if norm == "READY_FOR_DELIVERY":
        _mark_work_done(jc)
    if note:
        _add_note(jc, note)
    sync_booking(db, jc.booking_id, norm)
    log_action(db, "admin", actor, "STATUS_CHANGE", f"Job #{jc.job_card_number} transitioned from {previous} to {norm}.",
               entity="JobCard", entity_id=jc.id)
    _refresh_technician_load(db, jc.assigned_technician_id)
    return jc


def complete_job(db: Session, jc: JobCard, notes: str | None) -> JobCard:
    jc.job_status = "READY_FOR_DELIVERY"
    _mark_work_done(jc)
    _add_note(jc, notes or "Technician completed work. Ready for customer handover.")
    release_bay(db, jc.service_bay)
    inv = invoices.find_for_booking(db, jc.booking_id) or invoices.create_from_job_card(db, jc)
    jc.invoice_id = inv.id
    sync_booking(db, jc.booking_id, "READY_FOR_DELIVERY")
    notify_user(
        db, jc.customer_email, "Vehicle Ready for Collection / Delivery",
        f"All work on your {jc.vehicle_brand} {jc.vehicle_model} is finished and certified. Your invoice is ready for payment.",
        "success", f"/service/{jc.booking_id}",
    )
    _refresh_technician_load(db, jc.assigned_technician_id)
    return jc


def add_part(db: Session, jc: JobCard, inventory_part_id: str, quantity: int, unit_price: int | None) -> JobCard:
    if jc.job_status in ("COMPLETED", "CANCELLED"):
        raise ServiceError(f"Cannot add parts to a {jc.job_status.lower()} job card", 409)
    part: InventoryPart = inventory.reserve_stock(db, inventory_part_id, quantity)
    price = part.selling_price if unit_price is None else unit_price
    item = {
        "id": new_id("jcp"),
        "inventoryPartId": part.id,
        "name": part.name,
        "partNumber": part.part_number,
        "quantity": quantity,
        "unitPrice": price,
        "total": quantity * price,
    }
    jc.parts_required = _append(jc.parts_required, item)
    jc.job_status = "PARTS_RESERVED"
    _add_note(jc, f"Reserved {quantity}x {part.name} from warehouse.")
    sync_booking(db, jc.booking_id, "PARTS_RESERVED")
    return jc


def remove_part(db: Session, jc: JobCard, part_item_id: str) -> JobCard:
    item = next((p for p in jc.parts_required if p["id"] == part_item_id), None)
    if item is None:
        raise ServiceError("Part item not found on this job card", 404)
    if item.get("inventoryPartId"):
        inventory.release_reserved_stock(db, item["inventoryPartId"], item["quantity"])
    jc.parts_required = [p for p in jc.parts_required if p["id"] != part_item_id]
    _add_note(jc, f"Removed {item['name']} and released reserved stock.")
    return jc


def add_labour(jc: JobCard, description: str, hours: float, rate_per_hour: int) -> JobCard:
    jc.labour = _append(jc.labour, {
        "id": new_id("lab"), "description": description, "hours": hours,
        "ratePerHour": rate_per_hour, "total": round(hours * rate_per_hour),
    })
    return jc


def request_additional_work(db: Session, jc: JobCard, description: str, parts_cost: int, labour_cost: int) -> JobCard:
    from .common import js_round

    gst = js_round((parts_cost + labour_cost) * 0.18)
    jc.additional_work = _append(jc.additional_work, {
        "id": new_id("addw"), "description": description, "partsCost": parts_cost, "labourCost": labour_cost,
        "gst": gst, "total": parts_cost + labour_cost + gst, "status": "pending",
        "requestedAt": ist_now().strftime("%d/%m/%Y, %I:%M:%S %p"),
    })
    jc.approval_status = "PENDING"
    jc.job_status = "APPROVAL_PENDING"
    sync_booking(db, jc.booking_id, "APPROVAL_PENDING")
    total = parts_cost + labour_cost + gst
    notify_user(
        db, jc.customer_email, "Additional Work Approval Required",
        f"Diagnostic lead requested approval for: {description} (₹{inr(total)} incl. GST). Review in customer portal.",
        "warning", f"/service/{jc.booking_id}",
    )
    return jc


def respond_additional_work(db: Session, jc: JobCard, work_id: str, decision: str) -> JobCard:
    if not any(w["id"] == work_id for w in jc.additional_work):
        raise ServiceError("Additional work item not found", 404)
    stamp = ist_now().strftime("%d/%m/%Y, %I:%M:%S %p")
    jc.additional_work = [
        {**w, "status": decision, "respondedAt": stamp} if w["id"] == work_id else w for w in jc.additional_work
    ]
    has_pending = any(w["status"] == "pending" for w in jc.additional_work)
    jc.approval_status = "PENDING" if has_pending else ("APPROVED" if decision == "approved" else "REJECTED")
    jc.job_status = "WORK_IN_PROGRESS"
    sync_booking(db, jc.booking_id, "WORK_IN_PROGRESS")
    notify_user(
        db, jc.assigned_technician_id,
        f"Customer {'Approved' if decision == 'approved' else 'Rejected'} Additional Scope",
        f"Customer has {decision} additional work for Job #{jc.job_card_number}. Work in progress resumed.",
        "success" if decision == "approved" else "info",
    )
    return jc


def add_diagnosis(jc: JobCard, diagnosis: str, notes: str | None) -> JobCard:
    jc.technician_diagnosis = diagnosis
    _add_note(jc, notes or "Technician diagnosis updated.")
    return jc


def add_photo(jc: JobCard, url: str) -> JobCard:
    jc.photos = _append(jc.photos, url)
    return jc


def submit_quality_check(db: Session, jc: JobCard, inspector: str, items: dict[str, str], notes: str | None):
    unknown = set(items) - set(QC_KEYS)
    if unknown:
        raise ServiceError(f"Unknown QC checklist item(s): {', '.join(sorted(unknown))}", 422)
    failures = [k for k, v in items.items() if v == "FAIL"]
    passed = not failures

    db.add(QualityCheck(
        id=new_id("QC"), job_card_id=jc.id, inspector_name=inspector, items=items,
        overall_status="PASS" if passed else "FAIL", failure_reasons=failures, notes=notes,
    ))

    invoice: Invoice | None = None
    if passed:
        jc.job_status = "READY_FOR_DELIVERY"
        _mark_work_done(jc)
        _add_note(jc, f"Quality Audit PASSED by {inspector}. Vehicle certified ready for delivery.")
        invoice = invoices.create_from_job_card(db, jc)
        jc.invoice_id = invoice.id
        release_bay(db, jc.service_bay)
        sync_booking(db, jc.booking_id, "READY_FOR_DELIVERY")
        notify_user(
            db, jc.customer_email, "Vehicle Ready for Delivery",
            f"Quality inspection passed! Your {jc.vehicle_brand} {jc.vehicle_model} is sanitized, tested, and ready. "
            f"Invoice #{invoice.invoice_number} is generated.",
            "success", f"/service/{jc.booking_id}",
        )
    else:
        jc.job_status = "WORK_IN_PROGRESS"
        _add_note(jc, f"Quality Audit REJECTED by {inspector}. Failed items: {', '.join(failures)}. Returned to bay for rectification.")
        sync_booking(db, jc.booking_id, "WORK_IN_PROGRESS")
        notify_user(
            db, jc.assigned_technician_id, "Quality Check Rework Required",
            f"Job #{jc.job_card_number} failed QC on: {', '.join(failures)}. Rectification required.", "warning",
        )
    _refresh_technician_load(db, jc.assigned_technician_id)
    return passed, invoice


def deliver_vehicle(db: Session, jc: JobCard, delivery_type: str, driver_name: str | None, actor: User,
                    payment=None, approve_due=None) -> str:
    """Dispatch (doorstep) or hand the car back. Handing back records the money received now, and refuses to
    complete while anything is owed without the owner's credit approval (dues.assert_covered)."""
    if jc.job_status not in ("READY_FOR_DELIVERY", "OUT_FOR_DELIVERY"):
        raise ServiceError("Vehicle can only be delivered once the job is READY_FOR_DELIVERY", 409)

    if delivery_type == "doorstep_delivery" and jc.job_status != "OUT_FOR_DELIVERY":
        driver = driver_name or "Santosh Yadav"
        jc.job_status = "OUT_FOR_DELIVERY"
        _add_note(jc, f"Dispatched with valet chauffeur {driver}.")
        sync_booking(db, jc.booking_id, "OUT_FOR_DELIVERY", driver_name=driver, delivery_type=delivery_type)
        notify_user(
            db, jc.customer_email, "Vehicle Out for Doorstep Delivery",
            f"Valet chauffeur {driver} is en route with your {jc.vehicle_brand} {jc.vehicle_model}.",
            "info", f"/service/{jc.booking_id}",
        )
        return "Vehicle dispatched with driver"

    invoice = invoices.find_for_booking(db, jc.booking_id)
    if invoice is None:
        raise ServiceError("Make the invoice first", 409)
    if payment and payment.amount > 0:
        # Old dues of the same customer are paid first, then this bill (dues.past_bills, oldest first).
        invoices.allocate(db, invoice, dues.past_bills(db, invoice), payment.method, payment.amount,
                          payment.transaction_id, actor.name, actor.role, gateway="counter")
        db.flush()
    if approve_due:
        if not has_permission(actor, dues.CREDIT):
            raise ServiceError("Only the owner can approve credit", 403)
        if not dues.is_covered(db, invoice):
            dues.approve_inline(db, invoice, actor, approve_due.reason, approve_due.promise_date, "counter")
    dues.assert_covered(db, invoice)  # raises DueNotCovered: the router keeps the payment and stops here
    dues.cancel_pending(db, invoice)

    jc.job_status = "COMPLETED"
    jc.payment_status = "PAID" if invoices.is_closed(invoice) else ("PARTIAL" if invoice.paid_amount else jc.payment_status)
    _mark_work_done(jc)
    _add_note(jc, "Vehicle delivered to customer. All warranties activated.")

    for p in jc.parts_required:
        if p.get("inventoryPartId"):
            inventory.deduct_stock(db, p["inventoryPartId"], p["quantity"])
    release_bay(db, jc.service_bay)

    parts_cost = sum(p["total"] for p in jc.parts_required)
    labour_cost = sum(lab["total"] for lab in jc.labour)
    via = "valet chauffeur" if delivery_type == "doorstep_delivery" else "customer workshop pickup"
    db.add(ServiceHistory(
        id=new_id("sh"),
        vehicle_reg=jc.vehicle_reg_number,
        vehicle_name=f"{jc.vehicle_brand} {jc.vehicle_model} {jc.vehicle_variant}",
        customer_name=jc.customer_name,
        customer_email=jc.customer_email,
        date=date.today().isoformat(),
        odometer=jc.current_km,
        service_type=(jc.work_required[0] if jc.work_required else "Comprehensive Periodic Service"),
        parts_used=[f"{p['name']} (x{p['quantity']})" for p in jc.parts_required],
        parts_cost=parts_cost,
        labour_cost=labour_cost,
        total_cost=invoice.total if invoice else parts_cost + labour_cost,
        technician_name=jc.assigned_technician_name,
        job_card_number=jc.job_card_number,
        invoice_number=invoice.invoice_number if invoice else f"INV-{jc.job_card_number.replace('TORQX-JC-', '')}",
        notes=f"Service completed without defects. Delivered via {via}.",
    ))

    sync_booking(db, jc.booking_id, "COMPLETED", delivery_type=delivery_type, driver_name=driver_name,
                 delivery_timestamp=utcnow().isoformat(timespec="seconds") + "Z")
    # Garage name comes from the seeded brand_info setting (frontend/site.config.ts).
    brand = db.get(Setting, "brand_info")
    garage_name = (brand.value or {}).get("name") if brand else None
    notify_user(
        db, jc.customer_email, "Service Completed & Delivered",
        f"Thank you for choosing {garage_name or 'us'}! Your {jc.vehicle_brand} {jc.vehicle_model} service is complete with 6-month workshop warranty.",
        "success", f"/service/{jc.booking_id}",
    )
    tech = db.get(Technician, jc.assigned_technician_id)
    if tech:
        tech.completed_jobs += 1
    db.flush()
    _refresh_technician_load(db, jc.assigned_technician_id)
    return "Vehicle delivered and job marked COMPLETED"


def cancel_job(db: Session, jc: JobCard, reason: str | None, actor_name: str) -> JobCard:
    if jc.job_status in ("COMPLETED", "CANCELLED"):
        raise ServiceError(f"Job card is already {jc.job_status.lower()}", 409)
    jc.job_status = "CANCELLED"
    _add_note(jc, f"Job cancelled. Reason: {reason or 'Customer request'}")
    for p in jc.parts_required:
        if p.get("inventoryPartId"):
            inventory.release_reserved_stock(db, p["inventoryPartId"], p["quantity"])
    release_bay(db, jc.service_bay)
    sync_booking(db, jc.booking_id, "CANCELLED")
    log_action(db, "admin", actor_name, "CANCEL_JOB",
               f"Job #{jc.job_card_number} cancelled. Stock and bay released. Reason: {reason or 'N/A'}",
               entity="JobCard", entity_id=jc.id)
    _refresh_technician_load(db, jc.assigned_technician_id)
    return jc
