from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from tests.conftest import make_note, make_patient


async def test_create_and_list_notes_newest_first(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(session)
    now = datetime.now(UTC)

    older = await client.post(
        f"/patients/{patient.id}/notes",
        json={
            "content": "Initial consultation.",
            "author": "Dr. Early",
            "recorded_at": (now - timedelta(days=10)).isoformat(),
        },
    )
    newer = await client.post(
        f"/patients/{patient.id}/notes",
        json={"content": "Follow-up: improving.", "author": "Dr. Late"},
    )
    assert older.status_code == 201
    assert newer.status_code == 201

    listed = (await client.get(f"/patients/{patient.id}/notes")).json()
    assert [note["author"] for note in listed] == ["Dr. Late", "Dr. Early"]
    assert listed[0]["patient_id"] == str(patient.id)


async def test_create_note_rejects_empty_content(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(session)
    response = await client.post(f"/patients/{patient.id}/notes", json={"content": "   "})
    assert response.status_code == 422
    assert response.json()["error"] == "validation_error"


async def test_create_note_rejects_future_timestamp(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(session)
    future = (datetime.now(UTC) + timedelta(days=2)).isoformat()
    response = await client.post(
        f"/patients/{patient.id}/notes", json={"content": "Time travel", "recorded_at": future}
    )
    assert response.status_code == 422


async def test_notes_for_unknown_patient_return_404(client: AsyncClient) -> None:
    unknown = uuid.uuid4()
    assert (await client.get(f"/patients/{unknown}/notes")).status_code == 404
    assert (
        await client.post(f"/patients/{unknown}/notes", json={"content": "Hello"})
    ).status_code == 404


async def test_delete_note(client: AsyncClient, session: AsyncSession) -> None:
    patient = await make_patient(session)
    note = await make_note(session, patient)

    assert (await client.delete(f"/patients/{patient.id}/notes/{note.id}")).status_code == 204
    assert (await client.get(f"/patients/{patient.id}/notes")).json() == []
    assert (await client.delete(f"/patients/{patient.id}/notes/{note.id}")).status_code == 404


async def test_cannot_delete_a_note_through_another_patient(
    client: AsyncClient, session: AsyncSession
) -> None:
    owner = await make_patient(session, last_name="Owner")
    other = await make_patient(session, last_name="Other")
    note = await make_note(session, owner)

    response = await client.delete(f"/patients/{other.id}/notes/{note.id}")
    assert response.status_code == 404


async def test_deleting_a_patient_cascades_to_notes(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(session)
    await make_note(session, patient)

    assert (await client.delete(f"/patients/{patient.id}")).status_code == 204
    assert (await client.get(f"/patients/{patient.id}/notes")).status_code == 404
