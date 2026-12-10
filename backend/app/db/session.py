"""Async engine / session factory and the FastAPI session dependency."""

from __future__ import annotations

from collections.abc import AsyncIterator

from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

from app.core.config import settings

# SQLite (used by the test suite) does not accept pool sizing arguments.
_is_sqlite = settings.database_url.startswith("sqlite")
_engine_kwargs: dict[str, object] = {"echo": settings.db_echo, "future": True}
if not _is_sqlite:
    _engine_kwargs |= {
        "pool_size": settings.db_pool_size,
        "max_overflow": settings.db_max_overflow,
        "pool_pre_ping": True,
    }

engine = create_async_engine(settings.database_url, **_engine_kwargs)

if _is_sqlite:
    # SQLite ignores ON DELETE CASCADE unless foreign keys are enabled per connection,
    # so the test suite would otherwise behave differently from PostgreSQL.
    @event.listens_for(engine.sync_engine, "connect")
    def _enable_sqlite_foreign_keys(dbapi_connection, _record) -> None:  # noqa: ANN001
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()


SessionLocal = async_sessionmaker(
    bind=engine,
    expire_on_commit=False,
    autoflush=False,
)


async def get_session() -> AsyncIterator[AsyncSession]:
    """Yield a session per request and always close it.

    Routes own their transactions (`await session.commit()`), so a failed request
    rolls back implicitly when the context manager exits.
    """
    async with SessionLocal() as session:
        try:
            yield session
        except Exception:
            await session.rollback()
            raise
