"""Patient summary generation.

The narrative is synthesised from the profile and the notes in plain Python. There is
no network call and no configuration, and the output is stable enough to assert on in
tests.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

from app.models.note import Note
from app.models.patient import Patient
from app.schemas.patient import age_from_dob
from app.schemas.summary import PatientSummary


def _format_list(items: list[str]) -> str:
    cleaned = [item for item in items if item]
    if not cleaned:
        return ""
    if len(cleaned) == 1:
        return cleaned[0]
    return f"{', '.join(cleaned[:-1])} and {cleaned[-1]}"


def _plural(count: int, noun: str) -> str:
    return f"{count} {noun}" if count == 1 else f"{count} {noun}s"


def _relative_days(moment: datetime) -> str:
    delta = datetime.now(UTC) - (moment if moment.tzinfo else moment.replace(tzinfo=UTC))
    days = delta.days
    if days <= 0:
        return "today"
    if days == 1:
        return "yesterday"
    if days < 30:
        return f"{days} days ago"
    if days < 365:
        return f"{_plural(days // 30, 'month')} ago"
    return f"{_plural(days // 365, 'year')} ago"


def build_narrative(patient: Patient, notes: list[Note]) -> str:
    age = age_from_dob(patient.date_of_birth)
    blood = patient.blood_type.value
    blood_phrase = "an unrecorded blood type" if blood == "unknown" else f"blood type {blood}"

    paragraphs: list[str] = [
        f"{patient.first_name} {patient.last_name} is a {age}-year-old patient with "
        f"{blood_phrase}, currently flagged as {patient.status.value}."
    ]

    clinical: list[str] = []
    if patient.conditions:
        clinical.append(f"Documented conditions include {_format_list(patient.conditions)}.")
    else:
        clinical.append("No chronic conditions are recorded.")
    if patient.allergies:
        clinical.append(f"Known allergies: {_format_list(patient.allergies)}.")
    else:
        clinical.append("No known allergies are on file.")
    if patient.last_visit_at:
        clinical.append(
            f"The most recent visit was {_relative_days(patient.last_visit_at)} "
            f"({patient.last_visit_at.date().isoformat()})."
        )
    else:
        clinical.append("No visit has been recorded yet.")
    paragraphs.append(" ".join(clinical))

    if not notes:
        paragraphs.append(
            "There are no clinical notes for this patient, so no history can be synthesised yet."
        )
        return "\n\n".join(paragraphs)

    ordered = sorted(notes, key=lambda note: note.recorded_at)
    first, last = ordered[0], ordered[-1]
    if len(ordered) == 1:
        history = [
            f"The chart holds a single note, recorded on {last.recorded_at.date().isoformat()}."
        ]
    else:
        history = [
            f"The chart holds {len(ordered)} notes spanning "
            f"{first.recorded_at.date().isoformat()} to {last.recorded_at.date().isoformat()}."
        ]
    for note in ordered[-3:]:
        excerpt = " ".join(note.content.split())
        if len(excerpt) > 220:
            excerpt = f"{excerpt[:217]}..."
        attribution = f" ({note.author})" if note.author else ""
        history.append(f"On {note.recorded_at.date().isoformat()}{attribution}: {excerpt}")
    paragraphs.append(" ".join(history))

    paragraphs.append(
        f"Latest entry, {_relative_days(last.recorded_at)}: {' '.join(last.content.split())[:400]}"
    )
    return "\n\n".join(paragraphs)


def generate_summary(patient: Patient, notes: list[Note]) -> PatientSummary:
    return PatientSummary(
        patient_id=uuid.UUID(str(patient.id)),
        full_name=f"{patient.first_name} {patient.last_name}",
        age=age_from_dob(patient.date_of_birth),
        date_of_birth=patient.date_of_birth,
        blood_type=patient.blood_type.value,
        status=patient.status.value,
        conditions=list(patient.conditions),
        allergies=list(patient.allergies),
        note_count=len(notes),
        last_visit_at=patient.last_visit_at,
        narrative=build_narrative(patient, notes),
        generated_at=datetime.now(UTC),
    )
