"""quotation links: a secret token per quotation for the public PDF link

Revision ID: 0014_quotation_share
Revises: 0013_job_card_share
Create Date: 2026-12-07 18:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0014_quotation_share'
down_revision: Union[str, Sequence[str], None] = '0013_job_card_share'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('quotations') as batch:
        batch.add_column(sa.Column('share_token', sa.String(length=64), nullable=True))
        batch.create_index('ix_quotations_share_token', ['share_token'], unique=True)


def downgrade() -> None:
    with op.batch_alter_table('quotations') as batch:
        batch.drop_index('ix_quotations_share_token')
        batch.drop_column('share_token')
