"""Patient CRUD, list querying and aggregate stats."""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session
from app.models.enums import BloodType, PatientStatus
from app.schemas.common import ErrorResponse, Page
from app.schemas.patient import (
    PatientCreate,
    PatientRead,
    PatientSortField,
    PatientStats,
    PatientUpdate,
    SortOrder,
)
from app.services import patients as service

router = APIRouter(prefix="/patients", tags=["patients"])

NOT_FOUND = {status.HTTP_404_NOT_FOUND: {"model": ErrorResponse, "description": "Unknown patient"}}
INVALID = {
    status.HTTP_422_UNPROCESSABLE_ENTITY: {
        "model": ErrorResponse,
        "description": "Validation failed",
    }
}


@router.get(
    "/stats",
    response_model=PatientStats,
    summary="Aggregate patient counts for the dashboard",
)
async def patient_stats(session: AsyncSession = Depends(get_session)) -> PatientStats:
    return PatientStats.model_validate(await service.get_stats(session))


@router.get(
    "",
    response_model=Page[PatientRead],
    summary="List patients with search, filtering, sorting and pagination",
    responses=INVALID,
)
async def list_patients(
    session: AsyncSession = Depends(get_session),
    page: Annotated[int, Query(ge=1, description="1-based page number")] = 1,
    page_size: Annotated[int, Query(ge=1, le=service.MAX_PAGE_SIZE)] = 20,
    search: Annotated[
        str | None,
        Query(max_length=120, description="Matches first name, last name or email"),
    ] = None,
    status_in: Annotated[
        list[PatientStatus] | None,
        Query(alias="status", description="Repeatable: ?status=active&status=critical"),
    ] = None,
    blood_type: Annotated[list[BloodType] | None, Query()] = None,
    condition: Annotated[str | None, Query(max_length=120)] = None,
    allergy: Annotated[str | None, Query(max_length=120)] = None,
    min_age: Annotated[int | None, Query(ge=0, le=130)] = None,
    max_age: Annotated[int | None, Query(ge=0, le=130)] = None,
    visited_after: Annotated[datetime | None, Query()] = None,
    visited_before: Annotated[datetime | None, Query()] = None,
    sort_by: PatientSortField = PatientSortField.NAME,
    sort_order: SortOrder = SortOrder.ASC,
) -> Page[PatientRead]:
    query = service.PatientQuery(
        page=page,
        page_size=page_size,
        search=search.strip() if search else None,
        statuses=status_in or [],
        blood_types=blood_type or [],
        condition=condition,
        allergy=allergy,
        min_age=min_age,
        max_age=max_age,
        visited_after=visited_after,
        visited_before=visited_before,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    rows, total = await service.list_patients(session, query)
    return Page.build(
        items=[PatientRead.model_validate(row) for row in rows],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{patient_id}", response_model=PatientRead, responses=NOT_FOUND)
async def get_patient(
    patient_id: uuid.UUID, session: AsyncSession = Depends(get_session)
) -> PatientRead:
    return PatientRead.model_validate(await service.get_patient(session, patient_id))


@router.post(
    "",
    response_model=PatientRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a patient",
    responses=INVALID,
)
async def create_patient(
    payload: PatientCreate, session: AsyncSession = Depends(get_session)
) -> PatientRead:
    return PatientRead.model_validate(await service.create_patient(session, payload))


@router.put(
    "/{patient_id}",
    response_model=PatientRead,
    summary="Update a patient (only the fields present in the body are applied)",
    responses=NOT_FOUND | INVALID,
)
async def update_patient(
    patient_id: uuid.UUID,
    payload: PatientUpdate,
    session: AsyncSession = Depends(get_session),
) -> PatientRead:
    return PatientRead.model_validate(await service.update_patient(session, patient_id, payload))


@router.delete(
    "/{patient_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a patient and their notes",
    responses=NOT_FOUND,
)
async def delete_patient(
    patient_id: uuid.UUID, session: AsyncSession = Depends(get_session)
) -> Response:
    await service.delete_patient(session, patient_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
