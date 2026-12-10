"""FastAPI application factory and startup wiring."""

from __future__ import annotations

import asyncio
import logging
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from sqlalchemy import text

from app.api.middleware import RequestLoggingMiddleware
from app.api.routes import api_router
from app.core.config import settings
from app.core.errors import register_exception_handlers
from app.core.logging import configure_logging
from app.db.seed import seed_database
from app.db.session import SessionLocal, engine

logger = logging.getLogger(__name__)

BACKEND_DIR = Path(__file__).resolve().parent.parent

DB_CONNECT_ATTEMPTS = 15
DB_CONNECT_DELAY_SECONDS = 2.0


async def _wait_for_database() -> None:
    """Postgres can still be starting when the API container comes up."""
    last_error: Exception | None = None
    for attempt in range(1, DB_CONNECT_ATTEMPTS + 1):
        try:
            async with engine.connect() as connection:
                await connection.execute(text("SELECT 1"))
            return
        except Exception as exc:  # noqa: BLE001 - retried below
            last_error = exc
            logger.info(
                "Database not ready (attempt %d/%d): %s",
                attempt,
                DB_CONNECT_ATTEMPTS,
                type(exc).__name__,
            )
            await asyncio.sleep(DB_CONNECT_DELAY_SECONDS)
    raise RuntimeError("Database did not become available in time") from last_error


def _run_alembic_upgrade() -> None:
    """Run migrations in a worker thread (Alembic's env.py owns its own event loop)."""
    from alembic.config import Config

    from alembic import command

    config = Config(str(BACKEND_DIR / "alembic.ini"))
    config.set_main_option("script_location", str(BACKEND_DIR / "alembic"))
    command.upgrade(config, "head")


@asynccontextmanager
async def lifespan(_: FastAPI) -> AsyncIterator[None]:
    configure_logging(settings.log_level)
    logger.info("Starting %s", settings.app_name)

    await _wait_for_database()

    if settings.auto_migrate:
        await asyncio.to_thread(_run_alembic_upgrade)
        logger.info("Database migrations applied")

    if settings.auto_seed:
        async with SessionLocal() as session:
            await seed_database(session)

    yield

    await engine.dispose()


def create_app() -> FastAPI:
    app = FastAPI(
        title=settings.app_name,
        version=settings.api_version,
        summary="Patient management API for a medical practice dashboard.",
        lifespan=lifespan,
        docs_url="/docs",
        redoc_url="/redoc",
        openapi_url="/openapi.json",
    )

    app.add_middleware(RequestLoggingMiddleware)
    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["X-Request-ID", "Server-Timing"],
    )

    register_exception_handlers(app)
    app.include_router(api_router)
    return app


app = create_app()
