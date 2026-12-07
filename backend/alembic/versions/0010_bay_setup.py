"""workshop setup: retire service bays (kept for history, left out of slot capacity)

Revision ID: 0010_bay_setup
Revises: 0009_catalog_management
Create Date: 2026-12-05 18:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0010_bay_setup'
down_revision: Union[str, Sequence[str], None] = '0009_catalog_management'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('service_bays') as batch:
        batch.add_column(sa.Column('active', sa.Boolean(), nullable=False, server_default=sa.text('1')))


def downgrade() -> None:
    with op.batch_alter_table('service_bays') as batch:
        batch.drop_column('active')
