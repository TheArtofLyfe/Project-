from __future__ import annotations

from sqlalchemy.exc import IntegrityError

from app.core.errors import _describe_db_error


class _FakeDriverError(Exception):
    """Stands in for an asyncpg error, which quotes the offending value."""

    sqlstate = "23505"
    constraint_name = "uq_patients_email"


def test_database_error_description_leaves_out_row_values() -> None:
    exc = IntegrityError(
        "INSERT INTO patients (first_name, last_name, email) VALUES ($1, $2, $3)",
        {"first_name": "Amara", "last_name": "Okafor", "email": "amara.okafor@example.com"},
        _FakeDriverError(
            'duplicate key value violates unique constraint "uq_patients_email"\n'
            "DETAIL:  Key (email)=(amara.okafor@example.com) already exists."
        ),
    )

    described = _describe_db_error(exc)

    # The parameterised statement and the identifiers are useful in a log.
    assert "INSERT INTO patients" in described
    assert "uq_patients_email" in described
    assert "sqlstate=23505" in described
    # The values bound to that statement are patient data and must not appear.
    assert "Amara" not in described
    assert "Okafor" not in described
    assert "amara.okafor@example.com" not in described
