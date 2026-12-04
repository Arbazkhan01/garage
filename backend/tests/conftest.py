import os
import tempfile
from pathlib import Path

import pytest

# Must be set before `app` is imported: tests run against a throwaway SQLite file, never MySQL.
_tmp = Path(tempfile.mkdtemp()) / "torqx_test.db"
os.environ["DATABASE_URL"] = f"sqlite:///{_tmp}"
os.environ["DEBUG"] = "true"
# The UPI/Razorpay tests need online payments on; tests for "pay at handover" switch it off per test.
os.environ["ONLINE_PAYMENTS"] = "true"
os.environ["DUE_REMINDER_JOB"] = "false"  # tests call reminders.run_daily directly
os.environ["DUE_REMINDER_EMAILS"] = "false"

from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import text  # noqa: E402

from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.migrations import upgrade_to_head  # noqa: E402
from scripts.seed import seed  # noqa: E402


def reset_schema():
    """Fresh DB built by the Alembic migrations (so every test run also exercises them)."""
    Base.metadata.drop_all(bind=engine)
    with engine.begin() as conn:
        conn.execute(text("DROP TABLE IF EXISTS alembic_version"))
    upgrade_to_head()


@pytest.fixture(scope="module")
def client():
    reset_schema()
    with SessionLocal() as db:
        seed(db)
    with TestClient(app) as c:
        yield c


def login(client, email: str, password: str = "password123") -> dict:
    res = client.post("/api/auth/login", json={"identifier": email, "password": password})
    assert res.status_code == 200, res.text
    return {"Authorization": f"Bearer {res.json()['accessToken']}"}


@pytest.fixture(scope="module")
def admin(client):
    return login(client, "admin@torqx.com")


@pytest.fixture(scope="module")
def tech(client):
    return login(client, "rahul@torqx.com")


@pytest.fixture(scope="module")
def customer(client):
    return login(client, "vikram@torqx.com")


@pytest.fixture(autouse=True)
def _fresh_rate_limits():
    # Every test client shares one IP ("testclient"); start each test with empty rate-limit counters.
    from app.ratelimit import limiter

    limiter.reset()
    yield
