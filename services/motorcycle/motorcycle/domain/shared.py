"""Piezas base del dominio. No dependen de nada externo (regla 2)."""

from __future__ import annotations

import os
import time
import uuid
from decimal import ROUND_HALF_EVEN, Decimal

EMPTY_ID = uuid.UUID(int=0)


class DomainException(Exception):
    """Regla de negocio incumplida. El código es estable porque el frontend lo usa."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


class DomainEvent:
    """Algo relevante que pasó dentro del servicio. Los eventos de integración salen de aquí."""


def new_id() -> uuid.UUID:
    """UUID versión 7 (ordenado por tiempo), igual que Guid.CreateVersion7 en .NET."""
    millis = time.time_ns() // 1_000_000
    raw = bytearray(millis.to_bytes(6, "big") + os.urandom(10))
    raw[6] = (raw[6] & 0x0F) | 0x70
    raw[8] = (raw[8] & 0x3F) | 0x80
    return uuid.UUID(bytes=bytes(raw))


class Entity:
    id: uuid.UUID


class AggregateRoot(Entity):
    """Raíz de agregado: acumula sus eventos de dominio hasta que la unidad de trabajo los despacha."""

    def _raise(self, event: DomainEvent) -> None:
        events = self.__dict__.setdefault("_pending_events", [])
        events.append(event)

    @property
    def domain_events(self) -> list[DomainEvent]:
        return list(self.__dict__.get("_pending_events", []))

    def pull_domain_events(self) -> list[DomainEvent]:
        events = self.__dict__.get("_pending_events", [])
        self.__dict__["_pending_events"] = []
        return list(events)

    def clear_domain_events(self) -> None:
        self.__dict__["_pending_events"] = []


class Guard:
    @staticmethod
    def required(value: str | None, code: str, message: str) -> str:
        if value is None or not value.strip():
            raise DomainException(code, message)
        return value.strip()

    @staticmethod
    def optional(value: str | None) -> str | None:
        return None if value is None or not value.strip() else value.strip()

    @staticmethod
    def not_negative(value: Decimal, code: str, message: str) -> Decimal:
        if value < 0:
            raise DomainException(code, message)
        return value.quantize(Decimal("0.01"), rounding=ROUND_HALF_EVEN)

    @staticmethod
    def positive(value: int, code: str, message: str) -> int:
        if value <= 0:
            raise DomainException(code, message)
        return value
