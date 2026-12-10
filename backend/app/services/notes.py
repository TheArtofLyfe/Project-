"""Clinical note persistence."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.errors import NotFoundError
from app.models.note import Note
from app.schemas.note import NoteCreate
from app.services.patients import get_patient


async def list_notes(session: AsyncSession, patient_id: uuid.UUID) -> list[Note]:
    # Load the patient first: an unknown id should be a 404, not an empty list.
    await get_patient(session, patient_id)
    rows = await session.scalars(
        select(Note)
        .where(Note.patient_id == patient_id)
        .order_by(Note.recorded_at.desc(), Note.created_at.desc())
    )
    return list(rows.all())


async def create_note(session: AsyncSession, patient_id: uuid.UUID, payload: NoteCreate) -> Note:
    await get_patient(session, patient_id)
    note = Note(
        patient_id=patient_id,
        content=payload.content,
        author=payload.author,
        recorded_at=payload.recorded_at or datetime.now(UTC),
    )
    session.add(note)
    await session.commit()
    await session.refresh(note)
    return note


async def delete_note(session: AsyncSession, patient_id: uuid.UUID, note_id: uuid.UUID) -> None:
    note = await session.get(Note, note_id)
    if note is None or note.patient_id != patient_id:
        raise NotFoundError(f"Note {note_id} was not found for patient {patient_id}.")
    await session.delete(note)
    await session.commit()
