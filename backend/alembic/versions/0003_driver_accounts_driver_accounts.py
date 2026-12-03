"""driver accounts

Revision ID: 0003_driver_accounts
Revises: 0002_staff_accounts
Create Date: 2026-12-03 13:44:49.816655
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0003_driver_accounts'
down_revision: Union[str, Sequence[str], None] = '0002_staff_accounts'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


FK_NAME = "fk_pickup_drop_requests_driver_user_id"


def upgrade() -> None:
    with op.batch_alter_table("pickup_drop_requests", schema=None) as batch_op:
        batch_op.add_column(sa.Column("driver_user_id", sa.String(length=64), nullable=True))
        batch_op.create_index(batch_op.f("ix_pickup_drop_requests_driver_user_id"), ["driver_user_id"], unique=False)
        batch_op.create_foreign_key(FK_NAME, "users", ["driver_user_id"], ["id"], ondelete="SET NULL")


def downgrade() -> None:
    with op.batch_alter_table("pickup_drop_requests", schema=None) as batch_op:
        batch_op.drop_constraint(FK_NAME, type_="foreignkey")
        batch_op.drop_index(batch_op.f("ix_pickup_drop_requests_driver_user_id"))
        batch_op.drop_column("driver_user_id")
