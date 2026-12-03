"""The Alembic migrations must build exactly the schema described by app/models.py."""
from alembic.autogenerate import compare_metadata
from alembic.runtime.migration import MigrationContext

from app.database import Base, engine
from app.migrations import current_revision, head_revision, schema_status

from .conftest import reset_schema


def test_migrations_match_models():
    reset_schema()
    with engine.connect() as conn:
        diff = compare_metadata(MigrationContext.configure(conn, opts={"compare_type": True}), Base.metadata)
    assert diff == [], f"models.py and the migrations differ; add a migration: {diff}"


def test_schema_status_reports_up_to_date_and_missing_history():
    reset_schema()
    assert current_revision(engine) == head_revision()
    assert schema_status(engine) is None

    with engine.begin() as conn:
        conn.exec_driver_sql("DELETE FROM alembic_version")
    assert "alembic stamp 0001_baseline" in schema_status(engine)
    reset_schema()
