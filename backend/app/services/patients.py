"""Patient persistence and query logic.

The SQL lives here instead of in the route handlers. Route code is then left with
nothing but request parsing, and the filter and sort rules can be tested without
going through HTTP.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass, field
from datetime import UTC, date, datetime, timedelta

from sqlalchemy import Select, String, cast, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.models.enums import BloodType, PatientStatus
from app.models.patient import Patient
from app.schemas.patient import PatientCreate, PatientSortField, PatientUpdate, SortOrder

MAX_PAGE_SIZE = 200


@dataclass(slots=True)
class PatientQuery:
    """Normalised list-endpoint parameters."""

    page: int = 1
    page_size: int = 20
    search: str | None = None
    statuses: list[PatientStatus] = field(default_factory=list)
    blood_types: list[BloodType] = field(default_factory=list)
    condition: str | None = None
    allergy: str | None = None
    min_age: int | None = None
    max_age: int | None = None
    visited_after: datetime | None = None
    visited_before: datetime | None = None
    sort_by: PatientSortField = PatientSortField.NAME
    sort_order: SortOrder = SortOrder.ASC

    @property
    def offset(self) -> int:
        return (self.page - 1) * self.page_size


def _years_before(moment: date, years: int) -> date:
    """The same calendar day, `years` earlier. A 29 February lands on the 28th."""
    try:
        return moment.replace(year=moment.year - years)
    except ValueError:
        return date(moment.year - years, 2, 28)


def _dob_bounds(min_age: int | None, max_age: int | None) -> tuple[date | None, date | None]:
    """Translate an age range into date-of-birth bounds (lower exclusive, upper inclusive).

    Filtering runs against the indexed `date_of_birth` column instead of computing an
    age per row, so the index still applies. The bounds are real birthdays, not a
    multiple of 365.2425 days. Averaging the year drifts by a day either way, which is
    how a 59-year-old used to turn up under `min_age=60`.
    """
    today = datetime.now(UTC).date()
    # Born on or before this day, the patient has already had their min_age birthday.
    newest = None if min_age is None else _years_before(today, min_age)
    # Born on this day they are max_age + 1 today, so the bound itself is excluded.
    oldest_exclusive = None if max_age is None else _years_before(today, max_age + 1)
    return oldest_exclusive, newest


def _apply_filters(stmt: Select, query: PatientQuery) -> Select:
    if query.search:
        for token in query.search.split():
            pattern = f"%{token}%"
            stmt = stmt.where(
                or_(
                    Patient.first_name.ilike(pattern),
                    Patient.last_name.ilike(pattern),
                    Patient.email.ilike(pattern),
                )
            )

    if query.statuses:
        stmt = stmt.where(Patient.status.in_(query.statuses))

    if query.blood_types:
        stmt = stmt.where(Patient.blood_type.in_(query.blood_types))

    # The JSON array is matched as text so the same query works on PostgreSQL
    # (jsonb -> text) and on SQLite in the test suite.
    if query.condition:
        stmt = stmt.where(cast(Patient.conditions, String).ilike(f"%{query.condition}%"))

    if query.allergy:
        stmt = stmt.where(cast(Patient.allergies, String).ilike(f"%{query.allergy}%"))

    oldest_dob_exclusive, newest_dob = _dob_bounds(query.min_age, query.max_age)
    if newest_dob is not None:
        stmt = stmt.where(Patient.date_of_birth <= newest_dob)
    if oldest_dob_exclusive is not None:
        stmt = stmt.where(Patient.date_of_birth > oldest_dob_exclusive)

    if query.visited_after is not None:
        stmt = stmt.where(Patient.last_visit_at >= query.visited_after)
    if query.visited_before is not None:
        stmt = stmt.where(Patient.last_visit_at <= query.visited_before)

    return stmt


def _apply_sort(stmt: Select, query: PatientQuery) -> Select:
    descending = query.sort_order is SortOrder.DESC

    if query.sort_by is PatientSortField.NAME:
        columns = [Patient.last_name, Patient.first_name]
    elif query.sort_by is PatientSortField.AGE:
        # Older patient == earlier date_of_birth, so the direction is inverted.
        columns = [Patient.date_of_birth]
        descending = not descending
    elif query.sort_by is PatientSortField.LAST_VISIT:
        columns = [Patient.last_visit_at]
    elif query.sort_by is PatientSortField.STATUS:
        columns = [Patient.status, Patient.last_name]
    else:
        columns = [Patient.created_at]

    ordered = [col.desc() if descending else col.asc() for col in columns]
    if query.sort_by is PatientSortField.LAST_VISIT:
        # Patients who have never visited sort last in both directions.
        ordered = [clause.nullslast() for clause in ordered]
    # Stable tie-breaker keeps pagination deterministic across pages.
    return stmt.order_by(*ordered, Patient.id.asc())


async def list_patients(session: AsyncSession, query: PatientQuery) -> tuple[list[Patient], int]:
    base = _apply_filters(select(Patient), query)

    total = await session.scalar(
        select(func.count()).select_from(base.with_only_columns(Patient.id).subquery())
    )

    stmt = _apply_sort(base, query).offset(query.offset).limit(query.page_size)
    rows = (await session.scalars(stmt)).unique().all()
    return list(rows), int(total or 0)


async def get_patient(session: AsyncSession, patient_id: uuid.UUID) -> Patient:
    patient = await session.get(Patient, patient_id)
    if patient is None:
        raise NotFoundError(f"Patient {patient_id} was not found.")
    return patient


async def create_patient(session: AsyncSession, payload: PatientCreate) -> Patient:
    patient = Patient(**payload.model_dump())
    session.add(patient)
    await session.commit()
    await session.refresh(patient)
    return patient


async def update_patient(
    session: AsyncSession, patient_id: uuid.UUID, payload: PatientUpdate
) -> Patient:
    patient = await get_patient(session, patient_id)
    # exclude_unset keeps PUT usable for partial updates without nulling fields
    # the client never sent.
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(patient, key, value)
    await session.commit()
    await session.refresh(patient)
    return patient


async def delete_patient(session: AsyncSession, patient_id: uuid.UUID) -> None:
    patient = await get_patient(session, patient_id)
    await session.delete(patient)
    await session.commit()


async def get_stats(session: AsyncSession) -> dict[str, object]:
    status_rows = await session.execute(
        select(Patient.status, func.count()).group_by(Patient.status)
    )
    by_status = {str(getattr(s, "value", s)): int(c) for s, c in status_rows.all()}

    total = sum(by_status.values())

    dobs = (await session.scalars(select(Patient.date_of_birth))).all()
    today = datetime.now(UTC).date()
    ages = [
        today.year - d.year - ((today.month, today.day) < (d.month, d.day))
        for d in dobs
        if d is not None
    ]
    average_age = round(sum(ages) / len(ages), 1) if ages else None

    cutoff = datetime.now(UTC) - timedelta(days=30)
    recent = await session.scalar(
        select(func.count()).select_from(Patient).where(Patient.last_visit_at >= cutoff)
    )

    return {
        "total": total,
        "by_status": {status.value: by_status.get(status.value, 0) for status in PatientStatus},
        "average_age": average_age,
        "visits_last_30_days": int(recent or 0),
    }
