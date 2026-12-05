"""Service lifecycle state machine (port of frontend/src/services/serviceStateMachine.ts)."""

VALID_TRANSITIONS: dict[str, list[str]] = {
    "BOOKING_CONFIRMED": ["VEHICLE_RECEIVED", "CANCELLED"],
    "VEHICLE_RECEIVED": ["INSPECTION", "DIAGNOSIS", "CANCELLED"],
    "INSPECTION": ["DIAGNOSIS", "QUOTE_PENDING", "WORK_IN_PROGRESS"],
    "DIAGNOSIS": ["QUOTE_PENDING", "WORK_IN_PROGRESS", "APPROVAL_PENDING"],
    "QUOTE_PENDING": ["APPROVAL_PENDING", "WORK_IN_PROGRESS"],
    "APPROVAL_PENDING": ["PARTS_RESERVED", "WORK_IN_PROGRESS", "CANCELLED"],
    "PARTS_RESERVED": ["WORK_IN_PROGRESS"],
    "WORK_IN_PROGRESS": ["QUALITY_CHECK", "APPROVAL_PENDING"],
    "QUALITY_CHECK": ["READY_FOR_DELIVERY", "WORK_IN_PROGRESS"],  # back to WIP on QC fail
    "READY_FOR_DELIVERY": ["OUT_FOR_DELIVERY", "COMPLETED"],
    "OUT_FOR_DELIVERY": ["COMPLETED"],
    "COMPLETED": [],
    "CANCELLED": [],
}

_ALIASES: dict[str, str] = {
    "BOOKING_CONFIRMED": "BOOKING_CONFIRMED", "CONFIRMED": "BOOKING_CONFIRMED",
    "BOOKED": "BOOKING_CONFIRMED", "OPEN": "BOOKING_CONFIRMED",
    "VEHICLE_RECEIVED": "VEHICLE_RECEIVED", "RECEIVED": "VEHICLE_RECEIVED", "CHECKED_IN": "VEHICLE_RECEIVED",
    "INSPECTION": "INSPECTION", "INSPECTING": "INSPECTION", "DVI": "INSPECTION",
    "DIAGNOSIS": "DIAGNOSIS", "DIAGNOSING": "DIAGNOSIS",
    "QUOTE_PENDING": "QUOTE_PENDING", "QUOTE_SENT": "QUOTE_PENDING", "QUOTED": "QUOTE_PENDING",
    "APPROVAL_PENDING": "APPROVAL_PENDING", "AWAITING_APPROVAL": "APPROVAL_PENDING",
    "PENDING_APPROVAL": "APPROVAL_PENDING",
    "PARTS_RESERVED": "PARTS_RESERVED", "PARTS_ALLOCATED": "PARTS_RESERVED", "QUOTE_APPROVED": "PARTS_RESERVED",
    "WORK_IN_PROGRESS": "WORK_IN_PROGRESS", "IN_PROGRESS": "WORK_IN_PROGRESS", "WORKING": "WORK_IN_PROGRESS",
    "QUALITY_CHECK": "QUALITY_CHECK", "QC": "QUALITY_CHECK", "AUDIT": "QUALITY_CHECK",
    "READY_FOR_DELIVERY": "READY_FOR_DELIVERY", "READY_FOR_PICKUP": "READY_FOR_DELIVERY", "READY": "READY_FOR_DELIVERY",
    "OUT_FOR_DELIVERY": "OUT_FOR_DELIVERY", "ON_THE_WAY": "OUT_FOR_DELIVERY",
    "COMPLETED": "COMPLETED", "DELIVERED": "COMPLETED", "CLOSED": "COMPLETED",
    "CANCELLED": "CANCELLED", "CANCELED": "CANCELLED", "REJECTED": "CANCELLED",
}

TERMINAL = {"COMPLETED", "CANCELLED"}


def normalize_status(status: str | None) -> str:
    if not status:
        return "BOOKING_CONFIRMED"
    key = status.strip().upper().replace("-", "_").replace(" ", "_")
    return _ALIASES.get(key, "BOOKING_CONFIRMED")


def is_known_status(status: str | None) -> bool:
    if not status:
        return False
    return status.strip().upper().replace("-", "_").replace(" ", "_") in _ALIASES


def can_transition(current: str, nxt: str) -> bool:
    cur, new = normalize_status(current), normalize_status(nxt)
    return cur == new or new in VALID_TRANSITIONS.get(cur, [])


def allowed_transitions(current: str) -> list[str]:
    return VALID_TRANSITIONS.get(normalize_status(current), [])


# Work hasn't started yet in these states (the advance gate applies only before work starts; see services/advances.py).
# Migration 0008 keeps a frozen copy of the opposite list (every alias of the other states).
PRE_WORK = {"BOOKING_CONFIRMED", "VEHICLE_RECEIVED", "INSPECTION", "DIAGNOSIS", "QUOTE_PENDING", "CANCELLED"}


def work_not_started(status: str | None) -> bool:
    return normalize_status(status) in PRE_WORK
