"""Stock reservation rules (port of frontend/src/services/inventoryService.ts)."""
from sqlalchemy.orm import Session

from ..models import InventoryPart
from .common import ServiceError, log_action, notify_admins


def get_part(db: Session, part_id: str, *, lock: bool = False) -> InventoryPart:
    part = db.get(InventoryPart, part_id, with_for_update=lock)
    if part is None:
        raise ServiceError("Part not found in inventory catalog", 404)
    return part


def free_stock(part: InventoryPart) -> int:
    return part.stock_quantity - (part.reserved_quantity or 0)


def reserve_stock(db: Session, part_id: str, quantity: int) -> InventoryPart:
    """Reserve stock for a job. Raises ServiceError if free stock (stock - reserved) < quantity."""
    part = get_part(db, part_id, lock=True)
    free = free_stock(part)
    if free < quantity:
        notify_admins(
            db,
            "Stock Allocation Blocked",
            f'Job requested {quantity}x "{part.name}" but only {max(0, free)} units available in warehouse. Stock procurement needed.',
            "warning",
            permission="inventory.manage",
        )
        # keep the notification even though the request fails
        db.commit()
        raise ServiceError(f"Insufficient stock for {part.name}. Only {max(0, free)} unit(s) available.", 409)
    part.reserved_quantity = (part.reserved_quantity or 0) + quantity
    log_action(db, "admin", "TORQX Automation", "RESERVE_STOCK", f"Reserved {quantity} units of {part.name} for active job.", entity="InventoryPart", entity_id=part.id)
    return part


def release_reserved_stock(db: Session, part_id: str, quantity: int) -> None:
    part = db.get(InventoryPart, part_id, with_for_update=True)
    if part is None:
        return
    part.reserved_quantity = max(0, (part.reserved_quantity or 0) - quantity)
    log_action(db, "admin", "TORQX Automation", "RELEASE_STOCK", f"Released {quantity} reserved units of {part.name} back to available stock.", entity="InventoryPart", entity_id=part.id)


def _warn_if_low(db: Session, part: InventoryPart, title: str, extra: str = "") -> None:
    if part.stock_quantity <= part.min_stock:
        notify_admins(
            db,
            title,
            f'Part "{part.name}" is at {part.stock_quantity} units (Min threshold: {part.min_stock}). {extra}'.strip(),
            "warning",
            permission="inventory.manage",
        )


def deduct_stock(db: Session, part_id: str, quantity: int) -> None:
    """On job completion: stock -= qty and reserved -= qty."""
    part = db.get(InventoryPart, part_id, with_for_update=True)
    if part is None:
        return
    part.stock_quantity = max(0, part.stock_quantity - quantity)
    part.reserved_quantity = max(0, (part.reserved_quantity or 0) - quantity)
    log_action(db, "admin", "TORQX Automation", "DEDUCT_STOCK", f"Deducted {quantity} units of {part.name} upon job completion. Remaining stock: {part.stock_quantity}.", entity="InventoryPart", entity_id=part.id)
    _warn_if_low(db, part, "Low Stock Alert")


def adjust_stock(db: Session, part_id: str, new_quantity: int, reason: str | None, actor_name: str, actor_id: str) -> InventoryPart:
    part = get_part(db, part_id, lock=True)
    old = part.stock_quantity
    part.stock_quantity = max(0, new_quantity)
    log_action(
        db, "admin", actor_name, "STOCK_ADJUSTMENT",
        f"Manual stock count adjusted for {part.name} from {old} to {new_quantity}. Reason: {reason or 'Physical cycle count'}",
        user_id=actor_id, entity="InventoryPart", entity_id=part.id,
    )
    _warn_if_low(db, part, "Low Stock Warning", reason or "")
    return part
