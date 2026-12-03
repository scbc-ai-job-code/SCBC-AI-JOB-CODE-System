"""Add province, district and DS office to beneficial owners

Revision ID: 2a7c91d0b3e4
Revises: 1fdd71978f5a
"""
from alembic import op
import sqlalchemy as sa

revision = '2a7c91d0b3e4'
down_revision = '1fdd71978f5a'
branch_labels = None
depends_on = None


def upgrade():
    with op.batch_alter_table('beneficial_owners', schema=None) as batch_op:
        batch_op.add_column(sa.Column('province', sa.String(length=60), nullable=True))
        batch_op.add_column(sa.Column('district', sa.String(length=60), nullable=True))
        batch_op.add_column(sa.Column('ds_office', sa.String(length=100), nullable=True))


def downgrade():
    with op.batch_alter_table('beneficial_owners', schema=None) as batch_op:
        batch_op.drop_column('ds_office')
        batch_op.drop_column('district')
        batch_op.drop_column('province')
