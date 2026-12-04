"""udhaar: payments before the bill (booking_id, nullable invoice_id) and due approvals

Revision ID: 0006_udhaar
Revises: 0005_payment_verification
Create Date: 2026-12-04 10:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0006_udhaar'
down_revision: Union[str, Sequence[str], None] = '0005_payment_verification'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("payments", schema=None) as batch_op:
        batch_op.add_column(sa.Column("booking_id", sa.String(length=40), nullable=True))
        batch_op.alter_column("invoice_id", existing_type=sa.String(length=64), nullable=True)
        batch_op.create_index(batch_op.f("ix_payments_booking_id"), ["booking_id"], unique=False)
    op.execute("UPDATE payments SET booking_id = (SELECT invoices.booking_id FROM invoices WHERE invoices.id = payments.invoice_id)")

    op.create_table(
        "due_approvals",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("invoice_id", sa.String(length=64), nullable=False),
        sa.Column("booking_id", sa.String(length=40), nullable=False),
        sa.Column("amount", sa.Integer(), nullable=False),
        sa.Column("reason", sa.Text(), nullable=False),
        sa.Column("promise_date", sa.String(length=10), nullable=False),
        sa.Column("source", sa.String(length=16), nullable=False),
        sa.Column("pickup_request_id", sa.String(length=64), nullable=True),
        sa.Column("requested_by_id", sa.String(length=64), nullable=True),
        sa.Column("requested_by_name", sa.String(length=120), nullable=False),
        sa.Column("requested_by_role", sa.String(length=16), nullable=False),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("decided_by_name", sa.String(length=120), nullable=True),
        sa.Column("decided_at", sa.DateTime(), nullable=True),
        sa.Column("decision_note", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["invoice_id"], ["invoices.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("due_approvals", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_due_approvals_invoice_id"), ["invoice_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_due_approvals_booking_id"), ["booking_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_due_approvals_status"), ["status"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("due_approvals", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_due_approvals_status"))
        batch_op.drop_index(batch_op.f("ix_due_approvals_booking_id"))
        batch_op.drop_index(batch_op.f("ix_due_approvals_invoice_id"))
    op.drop_table("due_approvals")
    op.execute("DELETE FROM payments WHERE invoice_id IS NULL")
    with op.batch_alter_table("payments", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_payments_booking_id"))
        batch_op.alter_column("invoice_id", existing_type=sa.String(length=64), nullable=False)
        batch_op.drop_column("booking_id")
