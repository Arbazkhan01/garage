"""job card receipt links: a secret token per job card for the public PDF link

Revision ID: 0013_job_card_share
Revises: 0012_bill_share
Create Date: 2026-12-07 16:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0013_job_card_share'
down_revision: Union[str, Sequence[str], None] = '0012_bill_share'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('job_cards') as batch:
        batch.add_column(sa.Column('share_token', sa.String(length=64), nullable=True))
        batch.create_index('ix_job_cards_share_token', ['share_token'], unique=True)


def downgrade() -> None:
    with op.batch_alter_table('job_cards') as batch:
        batch.drop_index('ix_job_cards_share_token')
        batch.drop_column('share_token')
