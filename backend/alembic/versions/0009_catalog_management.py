"""catalogue management: hide car brands and add-ons (models/variants hide inside the brand JSON)

Revision ID: 0009_catalog_management
Revises: 0008_advance_insurance
Create Date: 2026-12-05 12:00:00
"""
from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op


revision: str = '0009_catalog_management'
down_revision: Union[str, Sequence[str], None] = '0008_advance_insurance'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('vehicle_brands') as batch:
        batch.add_column(sa.Column('active', sa.Boolean(), nullable=False, server_default=sa.text('1')))
    with op.batch_alter_table('addons') as batch:
        batch.add_column(sa.Column('active', sa.Boolean(), nullable=False, server_default=sa.text('1')))


def downgrade() -> None:
    with op.batch_alter_table('addons') as batch:
        batch.drop_column('active')
    with op.batch_alter_table('vehicle_brands') as batch:
        batch.drop_column('active')
