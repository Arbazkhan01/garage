import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from . import models  # noqa: F401  (register tables on Base.metadata)
from .config import get_settings
from .database import SessionLocal, engine
from .migrations import schema_status
from .routers import auth, bookings, catalog, contact, driver, dues, inventory, invoices, job_cards, notifications, payments, staff, technician, vehicles, workshop
from .services import common as common_service, reminders
from .services.common import ServiceError

settings = get_settings()
logger = logging.getLogger("uvicorn.error")


REMINDER_HOUR_IST = 10
REMINDER_TICK_SECONDS = 15 * 60


def _reminder_tick() -> None:
    """At or after 10:00 IST, the first process to claim today runs the daily payment reminders."""
    now = common_service.ist_now()
    if now.hour < REMINDER_HOUR_IST:
        return
    with SessionLocal() as db:
        if reminders.claim_day(db, now.date()):
            try:
                counts = reminders.run_daily(db, now.date())
                db.commit()
            except Exception:
                db.rollback()
                reminders.release_day(db, now.date())  # retried at the next tick; reminded customers are skipped
                raise
            logger.info("Daily payment reminders: %s", counts)


async def _reminder_loop() -> None:
    while True:
        try:
            await asyncio.to_thread(_reminder_tick)
        except Exception:  # never let reminders take the API down
            logger.exception("Daily payment reminders failed")
        await asyncio.sleep(REMINDER_TICK_SECONDS)


@asynccontextmanager
async def lifespan(_: FastAPI):
    if not settings.debug and (settings.jwt_secret == "change-me-in-production" or len(settings.jwt_secret) < 32):
        raise RuntimeError("Set JWT_SECRET to a random string of at least 32 characters when DEBUG=false")
    # The schema is owned by Alembic (backend/alembic). Refuse to serve a DB that is behind the code
    # in production; in development only warn, so a fresh checkout still starts.
    problem = schema_status(engine)
    if problem:
        if not settings.debug:
            raise RuntimeError(problem)
        logger.warning(problem)
    job = asyncio.create_task(_reminder_loop()) if settings.due_reminder_job and not problem else None
    yield
    if job:
        job.cancel()


app = FastAPI(
    title="Garage Platform API",
    version="1.0.0",
    description="Backend for the garage website and workshop platform (FastAPI + MySQL).",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(ServiceError)
async def service_error_handler(_: Request, exc: ServiceError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message, **getattr(exc, "extra", {})})


@app.get("/api/health", tags=["meta"])
def health():
    with SessionLocal() as db:
        db.execute(text("SELECT 1"))
    return {"status": "ok"}


for module in (auth, catalog, contact, vehicles, bookings, job_cards, invoices, inventory, workshop, notifications, staff, driver, technician, payments, dues):
    app.include_router(module.router)
