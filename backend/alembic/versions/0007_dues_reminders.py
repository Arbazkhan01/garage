"""dues part 2: settlement waivers and payment reminders

Revision ID: 0007_dues_reminders
Revises: 0006_udhaar
Create Date: 2026-12-04 18:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0007_dues_reminders'
down_revision: Union[str, Sequence[str], None] = '0006_udhaar'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("invoices", schema=None) as batch_op:
        batch_op.add_column(sa.Column("waived_amount", sa.Integer(), nullable=False, server_default="0"))

    op.create_table(
        "invoice_waivers",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("invoice_id", sa.String(length=64), nullable=False),
        sa.Column("booking_id", sa.String(length=40), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("request_id", sa.String(length=80), nullable=True),
        sa.Column("created_by_id", sa.String(length=64), nullable=True),
        sa.Column("created_by_name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("undone_at", sa.DateTime(), nullable=True),
        sa.Column("undone_by_name", sa.String(length=120), nullable=True),
        sa.ForeignKeyConstraint(["invoice_id"], ["invoices.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("invoice_waivers", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_invoice_waivers_invoice_id"), ["invoice_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_invoice_waivers_booking_id"), ["booking_id"], unique=False)

    op.create_table(
        "due_reminders",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("invoice_id", sa.String(length=64), nullable=False),
        sa.Column("customer_key", sa.String(length=190), nullable=False),
        sa.Column("channel", sa.String(length=16), nullable=False),
        sa.Column("stage", sa.String(length=16), nullable=False),
        sa.Column("sent_by_name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["invoice_id"], ["invoices.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("due_reminders", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_due_reminders_invoice_id"), ["invoice_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_due_reminders_customer_key"), ["customer_key"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("due_reminders", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_due_reminders_customer_key"))
        batch_op.drop_index(batch_op.f("ix_due_reminders_invoice_id"))
    op.drop_table("due_reminders")
    with op.batch_alter_table("invoice_waivers", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_invoice_waivers_booking_id"))
        batch_op.drop_index(batch_op.f("ix_invoice_waivers_invoice_id"))
    op.drop_table("invoice_waivers")
    with op.batch_alter_table("invoices", schema=None) as batch_op:
        batch_op.drop_column("waived_amount")
