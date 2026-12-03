from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..access import technician_for_user
from ..database import get_db
from ..deps import require_permission, require_technician_or
from ..models import InventoryPart, JobCard, PartRequest, User, utcnow
from ..permissions import VIEW_PARTS
from ..schemas import PartCreateIn, PartRequestIn, StockAdjustIn
from ..services import inventory
from ..services.common import ServiceError, log_action, new_id, notify_admins, notify_user
from ..utils import apply_updates, iso, serialize, serialize_many

router = APIRouter(prefix="/api/inventory", tags=["inventory"])

_viewer = require_technician_or(*VIEW_PARTS)        # see parts/requests (technicians: their own requests)
_manager = require_permission("inventory.manage")   # change the catalogue and stock

EDITABLE_PART_FIELDS = {
    "name", "part_number", "brand", "category", "compatible_vehicles", "supplier",
    "purchase_price", "selling_price", "gst", "min_stock", "warehouse_location",
}


@router.get("/parts")
def list_parts(low_stock: bool = False, out_of_stock: bool = False, staff: User = Depends(_viewer), db: Session = Depends(get_db)):
    q = select(InventoryPart).order_by(InventoryPart.name)
    if out_of_stock:
        q = q.where(InventoryPart.stock_quantity == 0)
    elif low_stock:
        q = q.where(InventoryPart.stock_quantity <= InventoryPart.min_stock, InventoryPart.stock_quantity > 0)
    return serialize_many(db.scalars(q))


@router.get("/parts/{part_id}")
def get_part(part_id: str, staff: User = Depends(_viewer), db: Session = Depends(get_db)):
    part = inventory.get_part(db, part_id)
    data = serialize(part)
    data["availableStock"] = max(0, inventory.free_stock(part))
    return data


@router.post("/parts", status_code=status.HTTP_201_CREATED)
def add_part(body: PartCreateIn, admin: User = Depends(_manager), db: Session = Depends(get_db)):
    part = InventoryPart(
        id=new_id("part"), reserved_quantity=0, created_at=iso(utcnow()) or "", **body.model_dump()
    )
    db.add(part)
    log_action(db, admin.role, admin.name, "ADD_PART", f"New part added: {part.name} ({part.part_number}).", user_id=admin.id, entity="InventoryPart", entity_id=part.id)
    db.commit()
    return serialize(part)


@router.put("/parts/{part_id}")
def update_part(part_id: str, body: dict[str, Any], admin: User = Depends(_manager), db: Session = Depends(get_db)):
    """Partial update of catalogue fields. Stock levels change only through /adjust, reserve and deduct flows."""
    part = inventory.get_part(db, part_id, lock=True)
    apply_updates(part, body, EDITABLE_PART_FIELDS)
    log_action(db, admin.role, admin.name, "UPDATE_PART", f"Part {part.name} updated.", user_id=admin.id, entity="InventoryPart", entity_id=part.id)
    db.commit()
    return serialize(part)


@router.delete("/parts/{part_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_part(part_id: str, admin: User = Depends(_manager), db: Session = Depends(get_db)):
    part = inventory.get_part(db, part_id, lock=True)
    if part.reserved_quantity:
        raise ServiceError("Cannot delete a part that is reserved for active jobs", 409)
    db.delete(part)
    log_action(db, admin.role, admin.name, "DELETE_PART", f"Part {part.name} removed from catalogue.", user_id=admin.id, entity="InventoryPart", entity_id=part_id)
    db.commit()


@router.post("/parts/{part_id}/adjust")
def adjust_stock(part_id: str, body: StockAdjustIn, admin: User = Depends(_manager), db: Session = Depends(get_db)):
    part = inventory.adjust_stock(db, part_id, body.new_quantity, body.reason, admin.name, admin.id)
    db.commit()
    return serialize(part)


# ------------------------------------------------------------------ part requests
@router.get("/part-requests")
def list_part_requests(status_: str | None = None, staff: User = Depends(_viewer), db: Session = Depends(get_db)):
    q = select(PartRequest).order_by(PartRequest.requested_at.desc())
    if staff.role == "technician":
        tech = technician_for_user(db, staff)
        q = q.where(PartRequest.technician_id == (tech.id if tech else "__none__"))
    if status_:
        q = q.where(PartRequest.status == status_.upper())
    return serialize_many(db.scalars(q))


@router.post("/part-requests", status_code=status.HTTP_201_CREATED)
def create_part_request(body: PartRequestIn, staff: User = Depends(require_technician_or("jobcards.manage")), db: Session = Depends(get_db)):
    part = inventory.get_part(db, body.part_id)
    jc = db.scalar(select(JobCard).where((JobCard.id == body.job_card_id) | (JobCard.job_card_number == body.job_card_id)))
    if jc is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Job card not found")
    tech = technician_for_user(db, staff)
    if staff.role == "technician" and (tech is None or jc.assigned_technician_id != tech.id):
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This job card is not assigned to you")

    req = PartRequest(
        id=new_id("PR"),
        job_card_id=jc.id,
        technician_id=tech.id if tech else jc.assigned_technician_id,
        technician_name=tech.name if tech else staff.name,
        part_id=part.id,
        part_name=part.name,
        part_number=part.part_number,
        quantity=body.quantity,
        status="REQUESTED",
        notes=body.notes,
    )
    db.add(req)
    notify_admins(db, "New Part Requisition", f"{req.technician_name} requested {req.quantity}x {part.name} for Job {jc.job_card_number}.", "info", permission="inventory.manage")
    db.commit()
    return serialize(req)


def _get_request(db: Session, request_id: str) -> PartRequest:
    req = db.get(PartRequest, request_id)
    if req is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Part request not found")
    if req.status != "REQUESTED":
        raise HTTPException(status.HTTP_409_CONFLICT, f"Request is already {req.status}")
    return req


@router.post("/part-requests/{request_id}/approve")
def approve_part_request(request_id: str, admin: User = Depends(_manager), db: Session = Depends(get_db)):
    req = _get_request(db, request_id)
    inventory.reserve_stock(db, req.part_id, req.quantity)  # raises 409 if not enough free stock
    req.status = "RESERVED"
    req.resolved_at = utcnow()
    notify_user(db, req.technician_id, "Part Request Approved",
                f"Warehouse approved and reserved {req.quantity}x {req.part_name} for {req.job_card_id}.", "success")
    db.commit()
    return serialize(req)


@router.post("/part-requests/{request_id}/reject")
def reject_part_request(request_id: str, admin: User = Depends(_manager), db: Session = Depends(get_db)):
    req = _get_request(db, request_id)
    req.status = "REJECTED"
    req.resolved_at = utcnow()
    notify_user(db, req.technician_id, "Part Request Rejected",
                f"Warehouse rejected your request for {req.quantity}x {req.part_name}.", "warning")
    db.commit()
    return serialize(req)
