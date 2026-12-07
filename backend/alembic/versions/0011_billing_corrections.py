"""billing corrections: void bills, refunds, counter discounts

Revision ID: 0011_billing_corrections
Revises: 0010_bay_setup
Create Date: 2026-12-06 10:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0011_billing_corrections'
down_revision: Union[str, Sequence[str], None] = '0010_bay_setup'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('invoices') as batch:
        batch.add_column(sa.Column('extra_discount', sa.Integer(), nullable=False, server_default='0'))
        batch.add_column(sa.Column('discount_reason', sa.Text(), nullable=True))
        batch.add_column(sa.Column('extra_received', sa.Integer(), nullable=False, server_default='0'))
        batch.add_column(sa.Column('refund_due', sa.Integer(), nullable=False, server_default='0'))
        batch.add_column(sa.Column('voided_at', sa.DateTime(), nullable=True))
        batch.add_column(sa.Column('voided_by', sa.String(length=120), nullable=True))
        batch.add_column(sa.Column('void_reason', sa.Text(), nullable=True))
        batch.add_column(sa.Column('replaced_by', sa.String(length=64), nullable=True))
    op.create_table(
        'refunds',
        sa.Column('id', sa.String(length=64), nullable=False),
        sa.Column('invoice_id', sa.String(length=64), nullable=False),
        sa.Column('booking_id', sa.String(length=40), nullable=False),
        sa.Column('amount', sa.Integer(), nullable=False),
        sa.Column('method', sa.String(length=32), nullable=False),
        sa.Column('reference', sa.String(length=80), nullable=True),
        sa.Column('note', sa.Text(), nullable=True),
        sa.Column('recorded_by', sa.String(length=120), nullable=False),
        sa.Column('created_at', sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(['invoice_id'], ['invoices.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_refunds_invoice_id', 'refunds', ['invoice_id'])
    op.create_index('ix_refunds_booking_id', 'refunds', ['booking_id'])


def downgrade() -> None:
    op.drop_index('ix_refunds_booking_id', table_name='refunds')
    op.drop_index('ix_refunds_invoice_id', table_name='refunds')
    op.drop_table('refunds')
    with op.batch_alter_table('invoices') as batch:
        for col in ('replaced_by', 'void_reason', 'voided_by', 'voided_at', 'refund_due', 'extra_received', 'discount_reason', 'extra_discount'):
            batch.drop_column(col)
