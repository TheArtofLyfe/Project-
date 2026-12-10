"""Clinical notes and the generated patient summary."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Response, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import get_session
from app.schemas.common import ErrorResponse
from app.schemas.note import NoteCreate, NoteRead
from app.schemas.summary import PatientSummary
from app.services import notes as note_service
from app.services import patients as patient_service
from app.services import summary as summary_service

router = APIRouter(prefix="/patients/{patient_id}", tags=["notes"])

NOT_FOUND = {
    status.HTTP_404_NOT_FOUND: {"model": ErrorResponse, "description": "Unknown patient or note"}
}


@router.get("/notes", response_model=list[NoteRead], responses=NOT_FOUND)
async def list_notes(
    patient_id: uuid.UUID, session: AsyncSession = Depends(get_session)
) -> list[NoteRead]:
    rows = await note_service.list_notes(session, patient_id)
    return [NoteRead.model_validate(row) for row in rows]


@router.post(
    "/notes",
    response_model=NoteRead,
    status_code=status.HTTP_201_CREATED,
    responses=NOT_FOUND,
)
async def create_note(
    patient_id: uuid.UUID,
    payload: NoteCreate,
    session: AsyncSession = Depends(get_session),
) -> NoteRead:
    return NoteRead.model_validate(await note_service.create_note(session, patient_id, payload))


@router.delete("/notes/{note_id}", status_code=status.HTTP_204_NO_CONTENT, responses=NOT_FOUND)
async def delete_note(
    patient_id: uuid.UUID,
    note_id: uuid.UUID,
    session: AsyncSession = Depends(get_session),
) -> Response:
    await note_service.delete_note(session, patient_id, note_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get(
    "/summary",
    response_model=PatientSummary,
    summary="Human-readable synthesis of the patient profile and notes",
    responses=NOT_FOUND,
)
async def patient_summary(
    patient_id: uuid.UUID, session: AsyncSession = Depends(get_session)
) -> PatientSummary:
    patient = await patient_service.get_patient(session, patient_id)
    notes = await note_service.list_notes(session, patient_id)
    return summary_service.generate_summary(patient, notes)
