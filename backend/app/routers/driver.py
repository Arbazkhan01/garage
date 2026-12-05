"""Driver portal: a driver sees only the pickups/drops assigned to them and records each step from the road."""
from datetime import date, timedelta

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..deps import require_roles
from ..models import Booking, PickupDropRequest, Setting, User
from ..permissions import ADMIN, DRIVER
from ..schemas import DriverAdvanceIn, DriverCollectIn, DueRequestIn
from ..services import dues, invoices, mailer, pickups
from ..services.common import ServiceError, inr, log_action

router = APIRouter(prefix="/api/driver", tags=["driver"])
_driver = require_roles(DRIVER)

# Allow-list of what a driver gets: enough to do the trip, nothing about the customer's email or the bill's
# details. On the drop leg they also see the balance due, so they know what to collect.
_TASK_FIELDS = ("id", "booking_id", "customer_name", "customer_phone", "vehicle_info", "pickup_address", "drop_address",
                "date", "time", "status", "notes")
_RECENT_DAYS = 14
_DROP_LEG = ("READY_FOR_DROP", "DELIVERED")
# Before the bill exists a driver may take an advance anywhere on the pickup leg.
_ADVANCE_LEG = ("DRIVER_ASSIGNED", "DRIVER_EN_ROUTE", "VEHICLE_PICKED_UP", "AT_WORKSHOP")


def _owner_phone(db: Session) -> str:
    """Who the driver calls when a credit request waits too long: the owner's phone, else the garage's."""
    owner = db.scalar(select(User).where(User.role == ADMIN, User.is_active.is_(True), User.phone.is_not(None), User.phone != "")
                      .order_by(User.created_at))
    if owner:
        return owner.phone
    brand = db.get(Setting, "brand_info")
    return ((brand.value or {}).get("phoneDisplay") or "") if brand else ""


def _approval(approval) -> dict | None:
    if approval is None:
        return None
    return {"id": approval.id, "status": approval.status, "requestedAt": approval.created_at.isoformat(timespec="seconds") + "Z",
            "decisionNote": approval.decision_note, "promiseDate": approval.promise_date}


def _task(db: Session, req: PickupDropRequest) -> dict:
    data = {"".join(w if i == 0 else w.title() for i, w in enumerate(k.split("_"))): getattr(req, k) for k in _TASK_FIELDS}
    data["nextStatus"] = pickups.driver_next_step(req)
    # Waiting on the workshop: the car is in service, the workshop marks it ready before the drop.
    data["waitingFor"] = "workshop" if req.status == "AT_WORKSHOP" else None
    # Money to collect at the drop (None = nothing to show: not on the drop leg yet, or no invoice made).
    data.update(amountDue=None, invoiceNumber=None, collectionPending=False, collectMode=None, uncovered=None, dueApproval=None,
                pastDues=[], totalOwed=None, insurerShare=0)
    data["ownerPhone"] = _owner_phone(db)
    bill = invoices.find_for_booking(db, req.booking_id)
    data["advancePaid"] = sum(p.amount for p in invoices.prebill_payments(db, req.booking_id))
    if bill is None and req.status in _ADVANCE_LEG:
        data["collectMode"] = "advance"
    inv = bill if req.status in _DROP_LEG else None
    if inv:
        data["collectMode"] = "bill"
        data["amountDue"] = invoices.remaining(inv)
        data["insurerShare"] = inv.insurer_share or 0
        data["invoiceNumber"] = inv.invoice_number
        data["collectionPending"] = invoices.pending_driver_collection(db, inv.id) is not None
        data["uncovered"] = dues.uncovered(db, inv)
        data["pastDues"] = dues.past_dues(db, inv)
        data["totalOwed"] = dues.total_owed(db, inv)
        data["dueApproval"] = _approval(dues.latest_for(db, inv))
    return data


def _own_task(db: Session, driver: User, ref: str) -> PickupDropRequest:
    req = db.get(PickupDropRequest, ref)
    if req is None or req.driver_user_id != driver.id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Trip not found")  # 404, not 403: don't confirm other trips exist
    return req


@router.get("/tasks")
def my_tasks(driver: User = Depends(_driver), db: Session = Depends(get_db)):
    """Open trips plus the ones delivered in the last two weeks, soonest first."""
    since = (date.today() - timedelta(days=_RECENT_DAYS)).isoformat()
    q = (
        select(PickupDropRequest)
        .where(PickupDropRequest.driver_user_id == driver.id)
        .where(or_(PickupDropRequest.status != "DELIVERED", PickupDropRequest.date >= since))
        .order_by(PickupDropRequest.date, PickupDropRequest.time)
    )
    return [_task(db, r) for r in db.scalars(q)]


@router.post("/tasks/{ref}/advance")
def advance_task(ref: str, body: DriverAdvanceIn, driver: User = Depends(_driver), db: Session = Depends(get_db)):
    req = _own_task(db, driver, ref)
    expected = pickups.driver_next_step(req)
    if body.status != expected:
        hint = f"next step is {expected}" if expected else "the workshop has to mark the car ready first"
        raise ServiceError(f"Can't move from {req.status} to {body.status}: {hint}", 409)
    pickups.advance(db, req, body.status, driver, body.note)
    db.commit()
    return _task(db, req)


@router.post("/tasks/{ref}/collect", status_code=status.HTTP_201_CREATED)
def collect_payment(ref: str, body: DriverCollectIn, driver: User = Depends(_driver), db: Session = Depends(get_db)):
    """The driver took cash/UPI at the drop. Goes to the office's payment queue; the invoice is paid once they confirm."""
    req = _own_task(db, driver, ref)
    inv = invoices.find_for_booking(db, req.booking_id)
    if inv is None and req.status in _ADVANCE_LEG:
        booking = db.get(Booking, req.booking_id)
        payment = invoices.record_prebill(db, booking, body.method, body.amount, body.reference, driver.name, gateway="driver")
        log_action(db, driver.role, driver.name, "DRIVER_COLLECTION",
                   f"Collected an advance of ₹{inr(payment.amount)} by {payment.method} for booking {req.booking_id}; waiting for the office to confirm.",
                   user_id=driver.id, entity="Booking", entity_id=req.booking_id)
        db.commit()
        return _task(db, req)
    if req.status not in _DROP_LEG:
        raise ServiceError("Collect payment when you drop the car back to the customer", 409)
    if inv is None:
        raise ServiceError("The workshop hasn't made the invoice for this car yet. Call them before taking any money.", 409)
    past = dues.past_bills(db, inv)
    # A retry of the same form is answered from what was recorded; otherwise one waiting collection per customer and
    # driver (cash has no reference to spot a retry, and paid-off old bills drop out of `past`).
    scope = [inv.id] + [b.id for b in dues.bills_of_customer(db, inv)]
    if invoices.already_recorded(db, scope, body.request_id):
        return _task(db, req)
    if dues.customer_collection_waiting(db, inv, driver.name):
        # Cash has no reference to spot a retry: one waiting collection per customer until the office confirms it.
        raise ServiceError("A collection for this customer is already waiting for the office to confirm it", 409)
    made = invoices.allocate(db, inv, past, body.method, body.amount, body.request_id, driver.name, driver.role,
                             gateway="driver", reference=body.reference)
    if not made:  # the same collection sent again: already recorded
        return _task(db, req)
    old = f" (incl. old bills {', '.join(b.invoice_number for b in past)})" if past else ""
    log_action(db, driver.role, driver.name, "DRIVER_COLLECTION",
               f"Collected ₹{inr(body.amount)} by {body.method} for Invoice {inv.invoice_number}{old} ({req.booking_id}); waiting for the office to confirm.",
               user_id=driver.id, entity="Invoice", entity_id=inv.id)
    db.commit()
    return _task(db, req)


@router.post("/tasks/{ref}/due-approval")
def request_credit(ref: str, body: DueRequestIn, background: BackgroundTasks, driver: User = Depends(_driver),
                   db: Session = Depends(get_db)):
    """At the customer's door with money still owed: ask the owner to let the car go on credit, then wait."""
    req = _own_task(db, driver, ref)
    if req.status != "READY_FOR_DROP":
        raise ServiceError("Ask for credit when you are dropping the car back", 409)
    inv = invoices.find_for_booking(db, req.booking_id)
    if inv is None:
        raise ServiceError("The bill for this car isn't made yet. Call the workshop.", 409)
    approval = dues.request(db, inv, body.reason, body.promise_date, "driver", driver, pickup_request_id=req.id)
    db.commit()
    if mailer.enabled():
        for to in dues.approver_emails(db):
            background.add_task(mailer.send, to, *dues.request_email(approval, inv))
    return _task(db, req)
