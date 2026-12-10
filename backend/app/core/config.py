"""Application settings, loaded from the environment once per process."""

from __future__ import annotations

import json
from functools import lru_cache
from typing import Annotated

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    # --- Core ---------------------------------------------------------------
    app_name: str = "Healthcare Dashboard API"
    api_version: str = "1.0.0"
    log_level: str = "INFO"

    # --- Database -----------------------------------------------------------
    # Async driver URL. Alembic derives its own sync URL from this value.
    database_url: str = "postgresql+asyncpg://healthcare:healthcare@localhost:5432/healthcare"
    db_pool_size: int = 10
    db_max_overflow: int = 20
    db_echo: bool = False

    # --- Startup behaviour --------------------------------------------------
    auto_migrate: bool = True
    auto_seed: bool = True

    # --- HTTP ---------------------------------------------------------------
    # NoDecode stops pydantic-settings from JSON-decoding this list, so the env
    # var can be the comma-separated form that is natural in a .env file.
    cors_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:5173", "http://localhost:8080"]
    )

    @field_validator("cors_origins", mode="before")
    @classmethod
    def _split_origins(cls, value: object) -> object:
        """Accept a comma-separated string or a JSON array."""
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                return json.loads(stripped)
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        return value

    @property
    def sync_database_url(self) -> str:
        """Alembic and other sync tooling need a non-async driver."""
        return self.database_url.replace("+asyncpg", "").replace("+aiosqlite", "")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
