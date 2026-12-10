"""Index patients.date_of_birth.

Revision ID: 0002_dob_index
Revises: 0001_initial
Create Date: 2026-12-09

The age filter turns into a range scan over date_of_birth, and the list can be
sorted by age, which sorts on the same column. Without an index both read the
whole table.

"""

from __future__ import annotations

from collections.abc import Sequence

from alembic import op

revision: str = "0002_dob_index"
down_revision: str | None = "0001_initial"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_index("ix_patients_date_of_birth", "patients", ["date_of_birth"])


def downgrade() -> None:
    op.drop_index("ix_patients_date_of_birth", table_name="patients")
