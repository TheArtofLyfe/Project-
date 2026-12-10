"""Initial schema: patients and patient_notes.

Revision ID: 0001_initial
Revises:
Create Date: 2025-12-08

"""

from __future__ import annotations

from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql

revision: str = "0001_initial"
down_revision: str | None = None
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None

BLOOD_TYPES = ("A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-", "unknown")
PATIENT_STATUSES = ("active", "inactive", "critical", "discharged")

JSON_ARRAY = sa.JSON().with_variant(postgresql.JSONB(), "postgresql")


def upgrade() -> None:
    op.create_table(
        "patients",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("first_name", sa.String(length=80), nullable=False),
        sa.Column("last_name", sa.String(length=80), nullable=False),
        sa.Column("date_of_birth", sa.Date(), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=True),
        sa.Column("phone", sa.String(length=32), nullable=True),
        sa.Column("address_line1", sa.String(length=160), nullable=True),
        sa.Column("city", sa.String(length=80), nullable=True),
        sa.Column("state", sa.String(length=80), nullable=True),
        sa.Column("postal_code", sa.String(length=16), nullable=True),
        sa.Column(
            "blood_type",
            sa.Enum(*BLOOD_TYPES, native_enum=False, length=16, name="bloodtype"),
            nullable=False,
        ),
        sa.Column(
            "status",
            sa.Enum(*PATIENT_STATUSES, native_enum=False, length=16, name="patientstatus"),
            nullable=False,
        ),
        sa.Column("allergies", JSON_ARRAY, nullable=False),
        sa.Column("conditions", JSON_ARRAY, nullable=False),
        sa.Column("last_visit_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
    )
    op.create_index("ix_patients_status", "patients", ["status"])
    op.create_index("ix_patients_last_visit_at", "patients", ["last_visit_at"])
    op.create_index("ix_patients_last_first", "patients", ["last_name", "first_name"])

    op.create_table(
        "patient_notes",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True, nullable=False),
        sa.Column("patient_id", sa.Uuid(as_uuid=True), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("author", sa.String(length=120), nullable=True),
        sa.Column(
            "recorded_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False
        ),
        sa.ForeignKeyConstraint(["patient_id"], ["patients.id"], ondelete="CASCADE"),
    )
    op.create_index("ix_patient_notes_patient_id", "patient_notes", ["patient_id"])
    op.create_index(
        "ix_patient_notes_patient_recorded",
        "patient_notes",
        ["patient_id", "recorded_at"],
    )


def downgrade() -> None:
    op.drop_index("ix_patient_notes_patient_recorded", table_name="patient_notes")
    op.drop_index("ix_patient_notes_patient_id", table_name="patient_notes")
    op.drop_table("patient_notes")
    op.drop_index("ix_patients_last_first", table_name="patients")
    op.drop_index("ix_patients_last_visit_at", table_name="patients")
    op.drop_index("ix_patients_status", table_name="patients")
    op.drop_table("patients")
