"""Technician summary: what they're working on now, their shift, and performance from real job cards."""
from collections import Counter
from datetime import datetime, time, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import JobCard, QualityCheck, ServiceBay, Technician
from .common import IST, ist_now

# The technician's work is done once a job reaches these; delivery afterwards is the front desk's.
DONE = ("READY_FOR_DELIVERY", "OUT_FOR_DELIVERY", "COMPLETED")
NOT_IN_BAY = DONE + ("CANCELLED",)
RECENT = 8


def _iso(dt: datetime | None) -> str | None:
    return dt.isoformat(timespec="seconds") + "Z" if dt else None


def _ist_midnight_utc(day) -> datetime:
    """Start of an IST calendar day as naive UTC (how the DB stores times)."""
    return datetime.combine(day, time(), IST).astimezone(timezone.utc).replace(tzinfo=None)


def _finished(jc: JobCard) -> datetime:
    return jc.work_completed_at or jc.updated_at


def _qc_by_job(db: Session, job_ids: list[str]) -> dict[str, list[QualityCheck]]:
    out: dict[str, list[QualityCheck]] = {}
    if not job_ids:
        return out
    for qc in db.scalars(select(QualityCheck).where(QualityCheck.job_card_id.in_(job_ids)).order_by(QualityCheck.timestamp)):
        out.setdefault(qc.job_card_id, []).append(qc)
    return out


def _jobs(db: Session, tech: Technician) -> list[JobCard]:
    return list(db.scalars(select(JobCard).where(JobCard.assigned_technician_id == tech.id).order_by(JobCard.created_at)))


def _performance(tech: Technician, done: list[JobCard], qcs: dict[str, list[QualityCheck]]) -> dict:
    today = ist_now().date()
    week_start = _ist_midnight_utc(today - timedelta(days=today.weekday()))
    month_start = _ist_midnight_utc(today.replace(day=1))
    checks = [qc for job in done for qc in qcs.get(job.id, [])]
    results = Counter(qc.overall_status for qc in checks)
    hours = [(_finished(j) - j.created_at).total_seconds() / 3600 for j in done if j.created_at]
    return {
        "thisWeek": sum(1 for j in done if _finished(j) >= week_start),
        "thisMonth": sum(1 for j in done if _finished(j) >= month_start),
        # completed_jobs also holds work from before this system; never show less than the job cards prove.
        "allTime": max(tech.completed_jobs or 0, len(done)),
        "avgHours": round(sum(hours) / len(hours), 1) if hours else None,
        "qcChecks": len(checks),
        "qcPassRate": round(results["PASS"] * 100 / len(checks), 1) if checks else None,
        "reworks": results["FAIL"],
        "rating": tech.rating,
    }


def _split(jobs: list[JobCard]) -> tuple[list[JobCard], list[JobCard]]:
    active = [j for j in jobs if j.job_status not in NOT_IN_BAY]
    done = sorted((j for j in jobs if j.job_status in DONE), key=_finished, reverse=True)
    return active, done


def performance(db: Session, tech: Technician) -> dict:
    _, done = _split(_jobs(db, tech))
    return {"technicianId": tech.id, **_performance(tech, done, _qc_by_job(db, [j.id for j in done]))}


def summary(db: Session, tech: Technician) -> dict:
    active, done = _split(_jobs(db, tech))
    qcs = _qc_by_job(db, [j.id for j in done])
    bays = {b.name: b for b in db.scalars(select(ServiceBay))}

    def current(j: JobCard) -> dict:
        bay = bays.get(j.service_bay)
        return {
            "jobCardId": j.id, "jobCardNumber": j.job_card_number, "bookingId": j.booking_id,
            "vehicle": f"{j.vehicle_brand} {j.vehicle_model}".strip(), "regNumber": j.vehicle_reg_number,
            "status": j.job_status, "bay": j.service_bay, "bayType": bay.type if bay else None,
            "checkedInAt": _iso(j.created_at),
        }

    def recent(j: JobCard) -> dict:
        checks = qcs.get(j.id, [])
        return {
            "jobCardId": j.id, "jobCardNumber": j.job_card_number,
            "vehicle": f"{j.vehicle_brand} {j.vehicle_model}".strip(),
            "service": j.work_required[0] if j.work_required else "",
            "finishedAt": _iso(_finished(j)),
            "hours": round((_finished(j) - j.created_at).total_seconds() / 3600, 1) if j.created_at else None,
            "qc": checks[-1].overall_status if checks else None,
            "reworks": sum(1 for qc in checks if qc.overall_status == "FAIL"),
        }

    return {
        "technician": {"id": tech.id, "name": tech.name, "role": tech.role, "specialization": tech.specialization,
                       "status": tech.status, "rating": tech.rating},
        "shift": {"start": tech.shift_start, "end": tech.shift_end},
        "current": [current(j) for j in active],
        "performance": _performance(tech, done, qcs),
        "recent": [recent(j) for j in done[:RECENT]],
    }
