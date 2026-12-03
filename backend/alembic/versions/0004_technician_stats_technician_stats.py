"""technician shifts and job finish time

Revision ID: 0004_technician_stats
Revises: 0003_driver_accounts
Create Date: 2026-12-03 16:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0004_technician_stats'
down_revision: Union[str, Sequence[str], None] = '0003_driver_accounts'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("technicians", schema=None) as batch_op:
        batch_op.add_column(sa.Column("shift_start", sa.String(length=5), server_default="09:00", nullable=False))
        batch_op.add_column(sa.Column("shift_end", sa.String(length=5), server_default="18:30", nullable=False))
    with op.batch_alter_table("job_cards", schema=None) as batch_op:
        batch_op.add_column(sa.Column("work_completed_at", sa.DateTime(), nullable=True))
    # Jobs already finished: the last update is the best record of when the work ended.
    op.execute("UPDATE job_cards SET work_completed_at = updated_at "
               "WHERE job_status IN ('READY_FOR_DELIVERY', 'OUT_FOR_DELIVERY', 'COMPLETED')")


def downgrade() -> None:
    with op.batch_alter_table("job_cards", schema=None) as batch_op:
        batch_op.drop_column("work_completed_at")
    with op.batch_alter_table("technicians", schema=None) as batch_op:
        batch_op.drop_column("shift_end")
        batch_op.drop_column("shift_start")
