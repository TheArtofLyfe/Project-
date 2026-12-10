"""Domain exceptions, plus the handlers that turn them into one error shape.

Every non-2xx response serialises to `ErrorResponse`
(`{"error": ..., "message": ..., "details": [...]}`). The frontend parses one
failure shape rather than a different one per endpoint.
"""

from __future__ import annotations

import logging
from typing import Any

from fastapi import FastAPI, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError, SQLAlchemyError
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.schemas.common import ErrorDetail, ErrorResponse

logger = logging.getLogger(__name__)


class AppError(Exception):
    """Base class for errors that map onto a known HTTP status."""

    status_code: int = status.HTTP_500_INTERNAL_SERVER_ERROR
    error_code: str = "internal_error"

    def __init__(self, message: str, *, details: list[ErrorDetail] | None = None) -> None:
        super().__init__(message)
        self.message = message
        self.details = details or []


class NotFoundError(AppError):
    status_code = status.HTTP_404_NOT_FOUND
    error_code = "not_found"


class ConflictError(AppError):
    status_code = status.HTTP_409_CONFLICT
    error_code = "conflict"


class ValidationFailedError(AppError):
    status_code = status.HTTP_422_UNPROCESSABLE_ENTITY
    error_code = "validation_error"


class UpstreamUnavailableError(AppError):
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    error_code = "upstream_unavailable"


def _describe_db_error(exc: SQLAlchemyError) -> str:
    """Identify a database failure without copying patient data into the log.

    str(exc) on a SQLAlchemy DBAPI error carries the failing statement and its
    bound parameters, and those parameters are patient data: names, dates of
    birth, diagnoses. The driver's own message can also quote the offending
    value, as PostgreSQL does in the DETAIL line of a unique violation. Logs
    are shipped and retained elsewhere, so they get the exception types, the
    SQLSTATE code, the constraint name and the parameterised SQL. The values
    stay out.
    """
    parts = [type(exc).__name__]
    orig = getattr(exc, "orig", None)
    if orig is not None:
        parts.append(type(orig).__name__)
    sqlstate = getattr(orig, "sqlstate", None) or getattr(orig, "pgcode", None)
    if sqlstate:
        parts.append(f"sqlstate={sqlstate}")
    constraint = getattr(orig, "constraint_name", None) or getattr(
        getattr(orig, "diag", None), "constraint_name", None
    )
    if constraint:
        parts.append(f"constraint={constraint}")
    statement = " ".join((getattr(exc, "statement", None) or "").split())
    if statement:
        parts.append(f"statement={statement[:200]!r}")
    return " ".join(parts)


def _payload(error: str, message: str, details: list[ErrorDetail] | None = None) -> dict[str, Any]:
    return ErrorResponse(error=error, message=message, details=details or []).model_dump()


def register_exception_handlers(app: FastAPI) -> None:
    @app.exception_handler(AppError)
    async def _app_error(_: Request, exc: AppError) -> JSONResponse:
        return JSONResponse(
            status_code=exc.status_code,
            content=_payload(exc.error_code, exc.message, exc.details),
        )

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        details = [
            ErrorDetail(
                # Drop the leading "body"/"query" segment: the UI cares about field names.
                field=".".join(str(part) for part in err["loc"][1:]) or None,
                # Pydantic prefixes messages raised by a validator with "Value error, ".
                # The message is shown next to the input, so the prefix only gets in the way.
                message=err["msg"].removeprefix("Value error, "),
            )
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content=_payload(
                "validation_error",
                "The submitted data is invalid. Please correct the highlighted fields.",
                details,
            ),
        )

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(_: Request, exc: StarletteHTTPException) -> JSONResponse:
        code = {
            status.HTTP_404_NOT_FOUND: "not_found",
            status.HTTP_405_METHOD_NOT_ALLOWED: "method_not_allowed",
        }.get(exc.status_code, "http_error")
        return JSONResponse(status_code=exc.status_code, content=_payload(code, str(exc.detail)))

    @app.exception_handler(IntegrityError)
    async def _integrity_error(_: Request, exc: IntegrityError) -> JSONResponse:
        logger.warning("Database integrity error: %s", _describe_db_error(exc))
        return JSONResponse(
            status_code=status.HTTP_409_CONFLICT,
            content=_payload(
                "conflict", "The request conflicts with the current state of the database."
            ),
        )

    @app.exception_handler(SQLAlchemyError)
    async def _database_error(_: Request, exc: SQLAlchemyError) -> JSONResponse:
        logger.error("Unhandled database error: %s", _describe_db_error(exc))
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content=_payload("database_unavailable", "The database is currently unavailable."),
        )

    @app.exception_handler(Exception)
    async def _unhandled(_: Request, exc: Exception) -> JSONResponse:
        logger.exception("Unhandled application error", exc_info=exc)
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content=_payload("internal_error", "An unexpected error occurred."),
        )
