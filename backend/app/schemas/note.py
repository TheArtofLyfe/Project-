"""Clinical note schemas."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Annotated

from pydantic import BaseModel, ConfigDict, Field, field_validator


class NoteCreate(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)

    content: Annotated[str, Field(min_length=1, max_length=5000)]
    author: Annotated[str | None, Field(max_length=120)] = None
    recorded_at: datetime | None = Field(
        default=None,
        description="Clinical timestamp of the note. Defaults to now; may be backdated.",
    )

    @field_validator("recorded_at")
    @classmethod
    def _not_in_future(cls, value: datetime | None) -> datetime | None:
        if value is None:
            return None
        normalised = value if value.tzinfo else value.replace(tzinfo=UTC)
        if normalised > datetime.now(UTC):
            raise ValueError("A note cannot be recorded in the future")
        return normalised


class NoteRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    patient_id: uuid.UUID
    content: str
    author: str | None
    recorded_at: datetime
    created_at: datetime
