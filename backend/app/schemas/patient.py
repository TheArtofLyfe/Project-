"""Patient request/response schemas and list-query parameters."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime
from enum import StrEnum
from typing import Annotated

from pydantic import (
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    ValidationInfo,
    computed_field,
    field_validator,
)

from app.models.enums import BloodType, PatientStatus

MAX_HUMAN_AGE_YEARS = 130

NameStr = Annotated[str, Field(min_length=1, max_length=80)]
PhoneStr = Annotated[str | None, Field(max_length=32, pattern=r"^[0-9+()\-.\s]{7,32}$")]
TagList = Annotated[list[Annotated[str, Field(min_length=1, max_length=120)]], Field(max_length=50)]


def age_from_dob(dob: date, *, today: date | None = None) -> int:
    today = today or datetime.now(UTC).date()
    return today.year - dob.year - ((today.month, today.day) < (dob.month, dob.day))


# --- Shared field validators ------------------------------------------------
# Defined once as plain functions so both the create and the update schema can
# reuse them without inheriting unrelated required fields.


def _check_dob(value: date | None) -> date | None:
    if value is None:
        return None
    today = datetime.now(UTC).date()
    if value > today:
        raise ValueError("Date of birth cannot be in the future")
    if age_from_dob(value, today=today) > MAX_HUMAN_AGE_YEARS:
        raise ValueError(f"Date of birth implies an age above {MAX_HUMAN_AGE_YEARS} years")
    return value


def _check_past_datetime(value: datetime | None, label: str) -> datetime | None:
    # The label is a noun phrase, not the column name. These messages end up beside
    # the input they belong to, and "last_visit_at" means nothing to whoever is
    # filling the form in.
    if value is None:
        return None
    normalised = value if value.tzinfo else value.replace(tzinfo=UTC)
    if normalised > datetime.now(UTC):
        raise ValueError(f"{label} cannot be in the future")
    return normalised


def _clean_tags(value: list[str] | None) -> list[str] | None:
    if value is None:
        return None
    seen: dict[str, None] = {}
    for raw in value:
        cleaned = raw.strip()
        if cleaned:
            seen.setdefault(cleaned, None)
    return list(seen)


class PatientBase(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    first_name: NameStr
    last_name: NameStr
    date_of_birth: date

    email: EmailStr | None = None
    phone: PhoneStr = None
    address_line1: Annotated[str | None, Field(max_length=160)] = None
    city: Annotated[str | None, Field(max_length=80)] = None
    state: Annotated[str | None, Field(max_length=80)] = None
    postal_code: Annotated[str | None, Field(max_length=16)] = None

    blood_type: BloodType = BloodType.UNKNOWN
    status: PatientStatus = PatientStatus.ACTIVE
    allergies: TagList = Field(default_factory=list)
    conditions: TagList = Field(default_factory=list)
    last_visit_at: datetime | None = None

    @field_validator("date_of_birth")
    @classmethod
    def _validate_dob(cls, value: date) -> date:
        return _check_dob(value)  # type: ignore[return-value]

    @field_validator("last_visit_at")
    @classmethod
    def _validate_last_visit(cls, value: datetime | None) -> datetime | None:
        return _check_past_datetime(value, "The last visit")

    @field_validator("allergies", "conditions")
    @classmethod
    def _validate_tags(cls, value: list[str]) -> list[str]:
        return _clean_tags(value) or []


class PatientCreate(PatientBase):
    """Payload for POST /patients."""


# Columns the table declares NOT NULL. Send an explicit `null` for one of them and
# the database rejects the write, which the API can only report as a 409 naming no
# field at all. PatientUpdate catches it first and answers 422 with the field name.
NON_NULLABLE_FIELDS = (
    "first_name",
    "last_name",
    "date_of_birth",
    "blood_type",
    "status",
    "allergies",
    "conditions",
)


class PatientUpdate(BaseModel):
    """Payload for PUT /patients/{id}.

    Every field is optional. Only the keys present in the body get applied, so the
    one endpoint covers a full replace and a one-field edit. Leaving a field out
    keeps its current value; sending `null` for one the table requires is an error.
    """

    model_config = ConfigDict(str_strip_whitespace=True)

    first_name: NameStr | None = None
    last_name: NameStr | None = None
    date_of_birth: date | None = None
    email: EmailStr | None = None
    phone: PhoneStr = None
    address_line1: Annotated[str | None, Field(max_length=160)] = None
    city: Annotated[str | None, Field(max_length=80)] = None
    state: Annotated[str | None, Field(max_length=80)] = None
    postal_code: Annotated[str | None, Field(max_length=16)] = None
    blood_type: BloodType | None = None
    status: PatientStatus | None = None
    allergies: TagList | None = None
    conditions: TagList | None = None
    last_visit_at: datetime | None = None

    @field_validator("date_of_birth")
    @classmethod
    def _validate_dob(cls, value: date | None) -> date | None:
        return _check_dob(value)

    @field_validator("last_visit_at")
    @classmethod
    def _validate_last_visit(cls, value: datetime | None) -> datetime | None:
        return _check_past_datetime(value, "The last visit")

    @field_validator("allergies", "conditions")
    @classmethod
    def _validate_tags(cls, value: list[str] | None) -> list[str] | None:
        return _clean_tags(value)

    @field_validator(*NON_NULLABLE_FIELDS, mode="before")
    @classmethod
    def _reject_explicit_null(cls, value: object, info: ValidationInfo) -> object:
        if value is None:
            raise ValueError(f"{info.field_name} cannot be null")
        return value


class PatientRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    first_name: str
    last_name: str
    date_of_birth: date
    email: str | None
    phone: str | None
    address_line1: str | None
    city: str | None
    state: str | None
    postal_code: str | None
    blood_type: BloodType
    status: PatientStatus
    allergies: list[str]
    conditions: list[str]
    last_visit_at: datetime | None
    created_at: datetime
    updated_at: datetime

    @computed_field  # type: ignore[prop-decorator]
    @property
    def age(self) -> int:
        return age_from_dob(self.date_of_birth)

    @computed_field  # type: ignore[prop-decorator]
    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}"


class PatientSortField(StrEnum):
    NAME = "name"
    AGE = "age"
    LAST_VISIT = "last_visit"
    STATUS = "status"
    CREATED_AT = "created_at"


class SortOrder(StrEnum):
    ASC = "asc"
    DESC = "desc"


class PatientStats(BaseModel):
    """Aggregate counts for the dashboard cards and the status chart."""

    total: int
    by_status: dict[str, int]
    average_age: float | None
    visits_last_30_days: int
