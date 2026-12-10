"""Test harness.

The suite runs against a throwaway SQLite file rather than PostgreSQL, so it needs
no running services. That only works because the models stay portable: ``sa.Uuid``
and JSON columns with a JSONB variant, never a PostgreSQL-only type.

The environment is set up *before* anything from ``app`` is imported, because
settings are read once at import time.
"""

from __future__ import annotations

import os
import tempfile
import uuid
from collections.abc import AsyncIterator
from datetime import UTC, datetime, timedelta
from pathlib import Path

import pytest

_TMP_DB = Path(tempfile.gettempdir()) / f"healthcare-test-{uuid.uuid4().hex}.sqlite3"
os.environ["DATABASE_URL"] = f"sqlite+aiosqlite:///{_TMP_DB}"
os.environ["AUTO_MIGRATE"] = "false"
os.environ["AUTO_SEED"] = "false"
os.environ["LOG_LEVEL"] = "WARNING"

from httpx import ASGITransport, AsyncClient  # noqa: E402
from sqlalchemy.ext.asyncio import AsyncSession  # noqa: E402

from app.db.base import Base  # noqa: E402
from app.db.session import SessionLocal, engine, get_session  # noqa: E402
from app.main import create_app  # noqa: E402
from app.models.enums import BloodType, PatientStatus  # noqa: E402
from app.models.note import Note  # noqa: E402
from app.models.patient import Patient  # noqa: E402


@pytest.fixture(autouse=True)
async def _schema() -> AsyncIterator[None]:
    """Fresh schema per test: cheap on SQLite and keeps tests independent."""
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)
        await connection.run_sync(Base.metadata.create_all)
    yield
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.drop_all)


@pytest.fixture
async def session() -> AsyncIterator[AsyncSession]:
    async with SessionLocal() as db_session:
        yield db_session


@pytest.fixture
async def client() -> AsyncIterator[AsyncClient]:
    """Client bound straight to the ASGI app, bypassing the lifespan."""
    app = create_app()

    async def _override() -> AsyncIterator[AsyncSession]:
        async with SessionLocal() as db_session:
            yield db_session

    app.dependency_overrides[get_session] = _override

    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as async_client:
        yield async_client


# --- Factories --------------------------------------------------------------


def patient_payload(**overrides: object) -> dict:
    payload: dict = {
        "first_name": "Ada",
        "last_name": "Lovelace",
        "date_of_birth": "1985-12-10",
        "email": "ada@example.com",
        "phone": "+1 (555) 010-2030",
        "address_line1": "12 Analytical Way",
        "city": "Springfield",
        "state": "CA",
        "postal_code": "90210",
        "blood_type": "O+",
        "status": "active",
        "allergies": ["Penicillin"],
        "conditions": ["Hypertension"],
        "last_visit_at": (datetime.now(UTC) - timedelta(days=5)).isoformat(),
    }
    payload.update(overrides)
    return payload


async def make_patient(session: AsyncSession, **overrides: object) -> Patient:
    defaults: dict = {
        "first_name": "Test",
        "last_name": "Patient",
        "date_of_birth": datetime(1980, 1, 1).date(),
        "blood_type": BloodType.O_POS,
        "status": PatientStatus.ACTIVE,
        "allergies": [],
        "conditions": [],
        "last_visit_at": datetime.now(UTC) - timedelta(days=10),
    }
    defaults.update(overrides)
    patient = Patient(**defaults)
    session.add(patient)
    await session.commit()
    await session.refresh(patient)
    return patient


async def make_note(session: AsyncSession, patient: Patient, **overrides: object) -> Note:
    defaults: dict = {
        "patient_id": patient.id,
        "content": "Routine follow-up, no new symptoms reported.",
        "author": "Dr. Test",
        "recorded_at": datetime.now(UTC) - timedelta(days=1),
    }
    defaults.update(overrides)
    note = Note(**defaults)
    session.add(note)
    await session.commit()
    await session.refresh(note)
    return note
