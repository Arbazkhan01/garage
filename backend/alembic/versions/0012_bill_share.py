"""bill share links: a secret token per invoice for the public PDF link

Revision ID: 0012_bill_share
Revises: 0011_billing_corrections
Create Date: 2026-12-07 10:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0012_bill_share'
down_revision: Union[str, Sequence[str], None] = '0011_billing_corrections'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('invoices') as batch:
        batch.add_column(sa.Column('share_token', sa.String(length=64), nullable=True))
        batch.create_index('ix_invoices_share_token', ['share_token'], unique=True)


def downgrade() -> None:
    with op.batch_alter_table('invoices') as batch:
        batch.drop_index('ix_invoices_share_token')
        batch.drop_column('share_token')
