"""Shared response envelopes."""

from __future__ import annotations

from typing import Generic, TypeVar

from pydantic import BaseModel, Field

T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    """Offset-paginated collection envelope."""

    items: list[T]
    total: int = Field(description="Total rows matching the filters, ignoring pagination")
    page: int = Field(ge=1)
    page_size: int = Field(ge=1)
    total_pages: int = Field(ge=0)
    has_next: bool
    has_previous: bool

    @classmethod
    def build(cls, *, items: list[T], total: int, page: int, page_size: int) -> Page[T]:
        total_pages = (total + page_size - 1) // page_size if page_size else 0
        return cls(
            items=items,
            total=total,
            page=page,
            page_size=page_size,
            total_pages=total_pages,
            has_next=page < total_pages,
            has_previous=page > 1,
        )


class ErrorDetail(BaseModel):
    field: str | None = Field(default=None, description="Dotted path of the offending field")
    message: str


class ErrorResponse(BaseModel):
    """Every non-2xx response from this API uses this shape."""

    error: str = Field(description="Stable, machine-readable error code")
    message: str = Field(description="Human-readable summary, safe to surface in the UI")
    details: list[ErrorDetail] = Field(default_factory=list)


class HealthResponse(BaseModel):
    status: str = "ok"
