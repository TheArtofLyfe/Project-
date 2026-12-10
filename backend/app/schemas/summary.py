"""Patient summary schema."""

from __future__ import annotations

import uuid
from datetime import date, datetime

from pydantic import BaseModel, Field


class PatientSummary(BaseModel):
    patient_id: uuid.UUID
    full_name: str
    age: int
    date_of_birth: date
    blood_type: str
    status: str
    conditions: list[str]
    allergies: list[str]
    note_count: int
    last_visit_at: datetime | None
    narrative: str = Field(description="Human-readable synthesis of the profile and notes")
    generated_at: datetime
