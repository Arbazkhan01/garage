"""payment verification (UPI claims, Razorpay)

Revision ID: 0005_payment_verification
Revises: 0004_technician_stats
Create Date: 2026-12-03 17:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0005_payment_verification'
down_revision: Union[str, Sequence[str], None] = '0004_technician_stats'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("payments", schema=None) as batch_op:
        batch_op.add_column(sa.Column("gateway", sa.String(length=16), nullable=True))
        batch_op.add_column(sa.Column("utr", sa.String(length=32), nullable=True))
        batch_op.add_column(sa.Column("gateway_order_id", sa.String(length=64), nullable=True))
        batch_op.add_column(sa.Column("payer_name", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("verified_by", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("verified_at", sa.DateTime(), nullable=True))
        batch_op.add_column(sa.Column("note", sa.Text(), nullable=True))
        batch_op.create_index(batch_op.f("ix_payments_utr"), ["utr"], unique=False)
        batch_op.create_index(batch_op.f("ix_payments_gateway_order_id"), ["gateway_order_id"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("payments", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_payments_gateway_order_id"))
        batch_op.drop_index(batch_op.f("ix_payments_utr"))
        for col in ("note", "verified_at", "verified_by", "payer_name", "gateway_order_id", "utr", "gateway"):
            batch_op.drop_column(col)
