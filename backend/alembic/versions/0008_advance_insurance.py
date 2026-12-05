"""parts 3-4: advance before work starts, insurance claims and the insurer's share

Revision ID: 0008_advance_insurance
Revises: 0007_dues_reminders
Create Date: 2026-12-04 22:30:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0008_advance_insurance'
down_revision: Union[str, Sequence[str], None] = '0007_dues_reminders'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

# Status names (every alias, upper-cased) that mean work has started or finished. Existing bookings in these get
# work_started_at, so jobs under way at deploy time are never blocked by the new advance rule. Anything else, including
# unknown names, counts as not started, exactly like services/state_machine.work_not_started. Frozen copy on purpose.
STARTED = (
    "APPROVAL_PENDING",
    "AUDIT",
    "AWAITING_APPROVAL",
    "CLOSED",
    "COMPLETED",
    "DELIVERED",
    "IN_PROGRESS",
    "ON_THE_WAY",
    "OUT_FOR_DELIVERY",
    "PARTS_ALLOCATED",
    "PARTS_RESERVED",
    "PENDING_APPROVAL",
    "QC",
    "QUALITY_CHECK",
    "QUOTE_APPROVED",
    "READY",
    "READY_FOR_DELIVERY",
    "READY_FOR_PICKUP",
    "WORKING",
    "WORK_IN_PROGRESS",
)


def upgrade() -> None:
    with op.batch_alter_table("bookings", schema=None) as batch_op:
        batch_op.add_column(sa.Column("work_started_at", sa.DateTime(), nullable=True))
        batch_op.add_column(sa.Column("advance_override_reason", sa.Text(), nullable=True))
        batch_op.add_column(sa.Column("advance_override_by", sa.String(length=120), nullable=True))
        batch_op.add_column(sa.Column("advance_override_at", sa.DateTime(), nullable=True))
    listed = ", ".join(f"'{s}'" for s in STARTED)
    op.execute(f"UPDATE bookings SET work_started_at = CURRENT_TIMESTAMP WHERE UPPER(REPLACE(REPLACE(status, '-', '_'), ' ', '_')) IN ({listed})")

    with op.batch_alter_table("invoices", schema=None) as batch_op:
        batch_op.add_column(sa.Column("insurer_share", sa.Integer(), nullable=False, server_default="0"))
    with op.batch_alter_table("invoice_waivers", schema=None) as batch_op:
        batch_op.add_column(sa.Column("source", sa.String(length=16), nullable=False, server_default="owner"))

    op.create_table(
        "insurance_claims",
        sa.Column("id", sa.String(length=64), nullable=False),
        sa.Column("booking_id", sa.String(length=40), nullable=False),
        sa.Column("invoice_id", sa.String(length=64), nullable=True),
        sa.Column("mode", sa.String(length=16), nullable=False),
        sa.Column("insurer_name", sa.String(length=120), nullable=False),
        sa.Column("policy_number", sa.String(length=80), nullable=False),
        sa.Column("claim_number", sa.String(length=80), nullable=False),
        sa.Column("surveyor_name", sa.String(length=120), nullable=True),
        sa.Column("approved_amount", sa.Integer(), nullable=True),
        sa.Column("insurer_paid", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("customer_refund_due", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("status", sa.String(length=16), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_by_name", sa.String(length=120), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.Column("updated_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    with op.batch_alter_table("insurance_claims", schema=None) as batch_op:
        batch_op.create_index(batch_op.f("ix_insurance_claims_booking_id"), ["booking_id"], unique=True)
        batch_op.create_index(batch_op.f("ix_insurance_claims_invoice_id"), ["invoice_id"], unique=False)
        batch_op.create_index(batch_op.f("ix_insurance_claims_status"), ["status"], unique=False)


def downgrade() -> None:
    with op.batch_alter_table("insurance_claims", schema=None) as batch_op:
        batch_op.drop_index(batch_op.f("ix_insurance_claims_status"))
        batch_op.drop_index(batch_op.f("ix_insurance_claims_invoice_id"))
        batch_op.drop_index(batch_op.f("ix_insurance_claims_booking_id"))
    op.drop_table("insurance_claims")
    with op.batch_alter_table("invoice_waivers", schema=None) as batch_op:
        batch_op.drop_column("source")
    with op.batch_alter_table("invoices", schema=None) as batch_op:
        batch_op.drop_column("insurer_share")
    with op.batch_alter_table("bookings", schema=None) as batch_op:
        batch_op.drop_column("advance_override_at")
        batch_op.drop_column("advance_override_by")
        batch_op.drop_column("advance_override_reason")
        batch_op.drop_column("work_started_at")
