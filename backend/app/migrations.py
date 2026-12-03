"""Alembic helpers used by the seed script and the startup check.

The schema is owned by the migrations in backend/alembic/versions. The API never creates or
alters tables itself; run `alembic upgrade head` (or `python -m scripts.seed`) instead.
"""
from pathlib import Path

from alembic import command
from alembic.config import Config
from alembic.runtime.migration import MigrationContext
from alembic.script import ScriptDirectory
from sqlalchemy.engine import Engine

_INI = Path(__file__).resolve().parents[1] / "alembic.ini"


def alembic_config() -> Config:
    return Config(str(_INI))


def head_revision() -> str | None:
    return ScriptDirectory.from_config(alembic_config()).get_current_head()


def current_revision(engine: Engine) -> str | None:
    with engine.connect() as conn:
        return MigrationContext.configure(conn).get_current_revision()


def upgrade_to_head() -> None:
    command.upgrade(alembic_config(), "head")


def schema_status(engine: Engine) -> str | None:
    """None when the DB is at the latest migration, otherwise a message saying what to run."""
    current, head = current_revision(engine), head_revision()
    if current == head:
        return None
    if current is None:
        return (
            "Database has no migration history. Existing DB with tables: run `alembic stamp 0001_baseline` "
            "once, then `alembic upgrade head`. Empty DB: run `python -m scripts.seed`."
        )
    return f"Database schema is at {current} but the code expects {head}: run `alembic upgrade head`."
