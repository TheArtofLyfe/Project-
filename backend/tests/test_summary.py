from __future__ import annotations

from datetime import UTC, datetime, timedelta

from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.enums import BloodType, PatientStatus
from app.services.summary import _relative_days
from tests.conftest import make_note, make_patient


async def test_summary_carries_the_clinical_facts(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(
        session,
        first_name="Amara",
        last_name="Okafor",
        blood_type=BloodType.O_POS,
        status=PatientStatus.ACTIVE,
        conditions=["Type 2 diabetes", "Hypertension"],
        allergies=["Penicillin"],
    )
    await make_note(
        session,
        patient,
        content="Annual review completed. Blood pressure well controlled.",
        recorded_at=datetime.now(UTC) - timedelta(days=3),
    )

    response = await client.get(f"/patients/{patient.id}/summary")
    assert response.status_code == 200

    body = response.json()
    assert body["full_name"] == "Amara Okafor"
    assert body["blood_type"] == "O+"
    assert body["note_count"] == 1
    # The narrative has to name the patient and carry the clinical facts over.
    assert "Amara Okafor" in body["narrative"]
    assert "Type 2 diabetes" in body["narrative"]
    assert "Penicillin" in body["narrative"]
    assert "Blood pressure well controlled" in body["narrative"]
    assert "a single note" in body["narrative"]


async def test_summary_handles_a_patient_with_no_notes(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(session, conditions=[], allergies=[], last_visit_at=None)

    body = (await client.get(f"/patients/{patient.id}/summary")).json()
    assert body["note_count"] == 0
    assert "no clinical notes" in body["narrative"].lower()
    assert "no known allergies" in body["narrative"].lower()


async def test_summary_narrative_orders_notes_chronologically(
    client: AsyncClient, session: AsyncSession
) -> None:
    patient = await make_patient(session)
    now = datetime.now(UTC)
    await make_note(session, patient, content="First visit.", recorded_at=now - timedelta(days=30))
    await make_note(session, patient, content="Latest review.", recorded_at=now - timedelta(days=1))

    narrative = (await client.get(f"/patients/{patient.id}/summary")).json()["narrative"]
    assert narrative.index("First visit.") < narrative.rindex("Latest review.")
    assert "2 notes spanning" in narrative


def test_relative_days_reads_as_english() -> None:
    now = datetime.now(UTC)
    assert _relative_days(now) == "today"
    assert _relative_days(now - timedelta(days=1)) == "yesterday"
    assert _relative_days(now - timedelta(days=4)) == "4 days ago"
    assert _relative_days(now - timedelta(days=45)) == "1 month ago"
    assert _relative_days(now - timedelta(days=100)) == "3 months ago"
    assert _relative_days(now - timedelta(days=400)) == "1 year ago"
    assert _relative_days(now - timedelta(days=900)) == "2 years ago"
