"""Patient ORM model."""

from __future__ import annotations

from datetime import date, datetime
from typing import TYPE_CHECKING

from sqlalchemy import JSON, Date, DateTime, Enum, Index, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.enums import BloodType, PatientStatus

if TYPE_CHECKING:
    from app.models.note import Note

# JSONB on PostgreSQL, plain JSON on SQLite so the test suite can run without a server.
StringList = JSON().with_variant(JSONB, "postgresql")


class Patient(UUIDPrimaryKeyMixin, TimestampMixin, Base):
    __tablename__ = "patients"

    # --- Identity -----------------------------------------------------------
    first_name: Mapped[str] = mapped_column(String(80), nullable=False)
    last_name: Mapped[str] = mapped_column(String(80), nullable=False)
    date_of_birth: Mapped[date] = mapped_column(Date, nullable=False)

    # --- Contact ------------------------------------------------------------
    email: Mapped[str | None] = mapped_column(String(255))
    phone: Mapped[str | None] = mapped_column(String(32))
    address_line1: Mapped[str | None] = mapped_column(String(160))
    city: Mapped[str | None] = mapped_column(String(80))
    state: Mapped[str | None] = mapped_column(String(80))
    postal_code: Mapped[str | None] = mapped_column(String(16))

    # --- Clinical -----------------------------------------------------------
    blood_type: Mapped[BloodType] = mapped_column(
        # native_enum=False stores the value as VARCHAR plus a CHECK constraint.
        # A native PostgreSQL enum would need an ALTER TYPE in every migration that
        # adds a status, and SQLite has no enum type to begin with.
        Enum(
            BloodType, native_enum=False, length=16, values_callable=lambda e: [m.value for m in e]
        ),
        nullable=False,
        default=BloodType.UNKNOWN,
    )
    status: Mapped[PatientStatus] = mapped_column(
        Enum(
            PatientStatus,
            native_enum=False,
            length=16,
            values_callable=lambda e: [m.value for m in e],
        ),
        nullable=False,
        default=PatientStatus.ACTIVE,
        index=True,
    )
    allergies: Mapped[list[str]] = mapped_column(StringList, nullable=False, default=list)
    conditions: Mapped[list[str]] = mapped_column(StringList, nullable=False, default=list)
    last_visit_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), index=True)

    notes: Mapped[list[Note]] = relationship(
        back_populates="patient",
        cascade="all, delete-orphan",
        # The database enforces ON DELETE CASCADE, so deleting a patient does not
        # need to load their notes first.
        passive_deletes=True,
        # Notes are never part of a patient response; the notes endpoints query
        # them directly. Raising keeps an accidental lazy load from firing a
        # query per row when serialising a list page.
        lazy="raise_on_sql",
    )

    __table_args__ = (
        # Supports the default list ordering and name search/sort.
        Index("ix_patients_last_first", "last_name", "first_name"),
        # The age filter is a date_of_birth range scan and the list can sort by age.
        Index("ix_patients_date_of_birth", "date_of_birth"),
    )

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"
