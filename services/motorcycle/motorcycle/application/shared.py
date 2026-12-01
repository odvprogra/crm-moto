"""Piezas comunes de la capa de aplicación: errores, validación, paginación y puertos."""

from __future__ import annotations

import math
from collections.abc import Awaitable, Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime
from typing import Any, Protocol, TypeVar

from ..domain.shared import AggregateRoot

T = TypeVar("T")


class AppError(Exception):
    """Error de aplicación con código estable; la API lo traduce a ProblemDetails."""

    status = 500

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class NotFoundError(AppError):
    status = 404


class ConflictError(AppError):
    status = 409


class ForbiddenError(AppError):
    status = 403


class UnauthorizedError(AppError):
    status = 401


class ValidationError(AppError):
    """Datos de entrada inválidos: 400 con la lista de campos, como FluentValidation en .NET."""

    status = 400

    def __init__(self, errors: list[dict[str, str]]) -> None:
        super().__init__("validation_failed", "Datos inválidos")
        self.errors = errors


class Validator:
    def __init__(self) -> None:
        self._errors: list[dict[str, str]] = []

    def check(self, condition: bool, field_name: str, message: str) -> Validator:
        if not condition:
            self._errors.append({"field": field_name, "message": message})
        return self

    def throw_if_invalid(self) -> None:
        if self._errors:
            raise ValidationError(self._errors)


def is_blank(value: str | None) -> bool:
    return value is None or not value.strip()


def max_length(value: str | None, limit: int) -> bool:
    return value is None or len(value) <= limit


# Paginación con las mismas reglas que el resto de MotoFlow.
DEFAULT_PAGE_SIZE = 20
MAX_PAGE_SIZE = 100


@dataclass(frozen=True)
class PageRequest:
    page: int
    size: int

    @classmethod
    def of(cls, page: int | None, size: int | None) -> PageRequest:
        return cls(max(0, page or 0), min(max(size if size is not None else DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE))

    @property
    def offset(self) -> int:
        return self.page * self.size


def paged_list(items: list[Any], request: PageRequest, total: int) -> dict[str, Any]:
    return {
        "items": items,
        "page": request.page,
        "size": request.size,
        "totalItems": total,
        "totalPages": math.ceil(total / request.size),
    }


def like_pattern(search: str | None) -> str | None:
    if is_blank(search):
        return None
    escaped = search.strip().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")  # type: ignore[union-attr]
    return f"%{escaped}%"


@dataclass(frozen=True)
class IntegrationMessage:
    """Mensaje de integración listo para el outbox. `type` es el exchange en RabbitMQ (§5.1)."""

    type: str
    kind: str  # "event" | "command"
    payload: dict[str, Any] = field(default_factory=dict)
    destination: str | None = None


class MessageBus(Protocol):
    async def publish(self, message: IntegrationMessage) -> None: ...


class UnitOfWork(Protocol):
    """Transacción de negocio: despacha los eventos de dominio, escribe el outbox y confirma junto."""

    async def run(self, work: Callable[[], Awaitable[T]]) -> T: ...

    def track(self, aggregate: AggregateRoot) -> None: ...


class Clock(Protocol):
    def now(self) -> datetime: ...


class SystemClock:
    def now(self) -> datetime:
        return datetime.now(UTC)


class Roles:
    ADMIN = "Admin"
    SALES = "Sales"
    RECEPTIONIST = "Receptionist"
    TECHNICIAN = "Technician"
    WORKSHOP_MANAGER = "WorkshopManager"
