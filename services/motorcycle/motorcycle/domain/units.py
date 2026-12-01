"""Unidades físicas: identificadores (VIN, número de serie) y la máquina de estados de la unidad."""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from enum import Enum

from .shared import EMPTY_ID, AggregateRoot, DomainEvent, DomainException, Guard, new_id

FIRST_MODEL_YEAR = 1950


@dataclass(frozen=True)
class Vin:
    """VIN de 17 caracteres, sin I, O ni Q (R11)."""

    value: str

    @classmethod
    def create(cls, value: str | None) -> Vin:
        normalized = (value or "").strip().upper()
        if not re.fullmatch(r"[A-HJ-NPR-Z0-9]{17}", normalized):
            raise DomainException(
                "motorcycle.invalid_vin", "El VIN debe tener 17 caracteres (letras y números, sin I, O ni Q)."
            )
        return cls(normalized)

    def __str__(self) -> str:
        return self.value


@dataclass(frozen=True)
class SerialNumber:
    value: str

    @classmethod
    def create(cls, value: str | None) -> SerialNumber:
        normalized = (value or "").strip().upper()
        if not re.fullmatch(r"[A-Z0-9-]{5,30}", normalized):
            raise DomainException(
                "motorcycle.invalid_serial_number",
                "El número de serie debe tener entre 5 y 30 caracteres (letras, números o guiones).",
            )
        return cls(normalized)

    def __str__(self) -> str:
        return self.value


class UnitOrigin(str, Enum):
    DEALER = "dealer"
    EXTERNAL = "external"


class UnitStatus(str, Enum):
    AVAILABLE = "available"
    RESERVED = "reserved"
    SOLD = "sold"
    DELIVERED = "delivered"
    EXTERNAL = "external"


@dataclass(frozen=True)
class VersionSnapshot:
    version_id: uuid.UUID
    brand: str
    model: str
    version: str
    base_price: Decimal


@dataclass(frozen=True)
class UnitRegistered(DomainEvent):
    unit_id: uuid.UUID
    vin: str


@dataclass(frozen=True)
class ExternalMotorcycleRegistered(DomainEvent):
    unit_id: uuid.UUID
    identifier: str
    owner_id: uuid.UUID


@dataclass(frozen=True)
class MotorcycleReserved(DomainEvent):
    unit_id: uuid.UUID
    reservation_id: uuid.UUID
    vin: str | None


@dataclass(frozen=True)
class MotorcycleReservationRejected(DomainEvent):
    unit_id: uuid.UUID
    reservation_id: uuid.UUID
    reason: str


@dataclass(frozen=True)
class MotorcycleReleased(DomainEvent):
    unit_id: uuid.UUID
    reservation_id: uuid.UUID | None
    sale_id: uuid.UUID | None


@dataclass(frozen=True)
class MotorcycleSold(DomainEvent):
    unit_id: uuid.UUID
    sale_id: uuid.UUID
    vin: str | None


@dataclass(frozen=True)
class OwnerAssigned(DomainEvent):
    unit_id: uuid.UUID
    vin: str | None
    serial_number: str | None
    origin: UnitOrigin
    brand: str
    model: str
    year: int
    color: str
    owner_id: uuid.UUID
    owner_name: str
    sale_id: uuid.UUID | None


class MotorcycleUnit(AggregateRoot):
    """Unidad de la concesionaria o moto externa. DISPONIBLE → RESERVADA → VENDIDA → ENTREGADA (R12)."""

    def __init__(self) -> None:
        self.id = new_id()
        self.origin = UnitOrigin.DEALER
        self.version_id: uuid.UUID | None = None
        self.vin: Vin | None = None
        self.serial_number: SerialNumber | None = None
        self.brand = ""
        self.model = ""
        self.version_name: str | None = None
        self.color = ""
        self.year = 0
        self.price: Decimal | None = None
        self.status = UnitStatus.AVAILABLE
        self.owner_id: uuid.UUID | None = None
        self.owner_name: str | None = None
        self.reservation_id: uuid.UUID | None = None
        self.customer_id: uuid.UUID | None = None
        self.sale_id: uuid.UUID | None = None
        self.row_version = 0
        self.created_at: datetime | None = None
        self.updated_at: datetime | None = None

    @property
    def identifier(self) -> str:
        if self.vin is not None:
            return self.vin.value
        if self.serial_number is not None:
            return self.serial_number.value
        return ""

    @property
    def _state(self) -> _UnitState:
        return _STATES[UnitStatus(self.status)]

    @classmethod
    def register_dealer_unit(
        cls, version: VersionSnapshot, vin: Vin, color: str, year: int, price: Decimal | None, now: datetime
    ) -> MotorcycleUnit:
        unit = cls()
        unit.origin = UnitOrigin.DEALER
        unit.version_id = version.version_id
        unit.vin = vin
        unit.brand = version.brand
        unit.model = version.model
        unit.version_name = version.version
        unit.color = Guard.required(color, "motorcycle.color_required", "El color es obligatorio.")
        unit.year = _valid_year(year, now)
        unit.price = Guard.not_negative(
            price if price is not None else version.base_price, "motorcycle.invalid_price", "El precio no puede ser negativo."
        )
        unit.status = UnitStatus.AVAILABLE
        unit.created_at = now
        unit.updated_at = now
        unit._raise(UnitRegistered(unit.id, vin.value))
        return unit

    @classmethod
    def register_external(
        cls,
        vin: Vin | None,
        serial_number: SerialNumber | None,
        brand: str,
        model: str,
        year: int,
        color: str,
        owner_id: uuid.UUID,
        owner_name: str,
        now: datetime,
    ) -> MotorcycleUnit:
        if vin is None and serial_number is None:
            raise DomainException("motorcycle.identifier_required", "Indica el VIN o el número de serie de la moto.")
        if owner_id == EMPTY_ID:
            raise DomainException("motorcycle.owner_required", "La moto externa necesita un propietario.")

        unit = cls()
        unit.origin = UnitOrigin.EXTERNAL
        unit.vin = vin
        unit.serial_number = serial_number
        unit.brand = Guard.required(brand, "motorcycle.brand_required", "La marca es obligatoria.")
        unit.model = Guard.required(model, "motorcycle.model_required", "El modelo es obligatorio.")
        unit.color = Guard.required(color, "motorcycle.color_required", "El color es obligatorio.")
        unit.year = _valid_year(year, now)
        unit.status = UnitStatus.EXTERNAL
        unit.owner_id = owner_id
        unit.owner_name = Guard.required(owner_name, "motorcycle.owner_required", "El nombre del propietario es obligatorio.")
        unit.created_at = now
        unit.updated_at = now
        unit._raise(ExternalMotorcycleRegistered(unit.id, unit.identifier, owner_id))
        unit._raise_owner_assigned(None)
        return unit

    def request_reservation(self, reservation_id: uuid.UUID, customer_id: uuid.UUID, now: datetime) -> None:
        self._state.request_reservation(self, reservation_id, customer_id, now)

    def release(self, reservation_id: uuid.UUID | None, sale_id: uuid.UUID | None, now: datetime) -> None:
        self._state.release(self, reservation_id, sale_id, now)

    def mark_as_sold(self, reservation_id: uuid.UUID, sale_id: uuid.UUID, now: datetime) -> None:
        self._state.mark_as_sold(self, reservation_id, sale_id, now)

    def deliver(self, sale_id: uuid.UUID, owner_id: uuid.UUID, owner_name: str, now: datetime) -> None:
        self._state.deliver(self, sale_id, owner_id, owner_name, now)

    # Transiciones que aplican los estados

    def _apply_reserved(self, reservation_id: uuid.UUID, customer_id: uuid.UUID, now: datetime) -> None:
        self.reservation_id = reservation_id
        self.customer_id = customer_id
        self._move_to(UnitStatus.RESERVED, now)
        self._raise(MotorcycleReserved(self.id, reservation_id, self.vin.value if self.vin else None))

    def _reject_reservation(self, reservation_id: uuid.UUID, reason: str) -> None:
        self._raise(MotorcycleReservationRejected(self.id, reservation_id, reason))

    def _apply_released(self, now: datetime) -> None:
        released_reservation = self.reservation_id
        released_sale = self.sale_id
        self.reservation_id = None
        self.customer_id = None
        self.sale_id = None
        self._move_to(UnitStatus.AVAILABLE, now)
        self._raise(MotorcycleReleased(self.id, released_reservation, released_sale))

    def _apply_sold(self, sale_id: uuid.UUID, now: datetime) -> None:
        self.sale_id = sale_id
        self._move_to(UnitStatus.SOLD, now)
        self._raise(MotorcycleSold(self.id, sale_id, self.vin.value if self.vin else None))

    def _apply_delivered(self, owner_id: uuid.UUID, owner_name: str, now: datetime) -> None:
        self.owner_id = owner_id
        self.owner_name = Guard.required(owner_name, "motorcycle.owner_required", "El nombre del propietario es obligatorio.")
        self._move_to(UnitStatus.DELIVERED, now)
        self._raise_owner_assigned(self.sale_id)

    def _raise_owner_assigned(self, sale_id: uuid.UUID | None) -> None:
        self._raise(
            OwnerAssigned(
                self.id,
                self.vin.value if self.vin else None,
                self.serial_number.value if self.serial_number else None,
                UnitOrigin(self.origin),
                self.brand,
                self.model if self.version_name is None else f"{self.model} {self.version_name}",
                self.year,
                self.color,
                self.owner_id or EMPTY_ID,
                self.owner_name or "",
                sale_id,
            )
        )

    def _move_to(self, status: UnitStatus, now: datetime) -> None:
        self.status = status
        self.updated_at = now
        self.row_version += 1


def _valid_year(year: int, now: datetime) -> int:
    if year < FIRST_MODEL_YEAR or year > now.year + 1:
        raise DomainException("motorcycle.invalid_year", f"El año debe estar entre {FIRST_MODEL_YEAR} y {now.year + 1}.")
    return year


# Patrón State: cada estado decide qué transición acepta.


class _UnitState:
    label = ""

    def request_reservation(self, unit: MotorcycleUnit, reservation_id: uuid.UUID, customer_id: uuid.UUID, now: datetime) -> None:
        unit._reject_reservation(reservation_id, "La unidad no está disponible.")

    def release(self, unit: MotorcycleUnit, reservation_id: uuid.UUID | None, sale_id: uuid.UUID | None, now: datetime) -> None:
        raise self._invalid("liberar")

    def mark_as_sold(self, unit: MotorcycleUnit, reservation_id: uuid.UUID, sale_id: uuid.UUID, now: datetime) -> None:
        raise self._invalid("marcar como vendida")

    def deliver(self, unit: MotorcycleUnit, sale_id: uuid.UUID, owner_id: uuid.UUID, owner_name: str, now: datetime) -> None:
        raise self._invalid("entregar")

    def _invalid(self, action: str) -> DomainException:
        return DomainException("motorcycle.invalid_transition", f"No se puede {action} una unidad {self.label}.")


class _Available(_UnitState):
    label = "disponible"

    def request_reservation(self, unit, reservation_id, customer_id, now):  # type: ignore[no-untyped-def]
        unit._apply_reserved(reservation_id, customer_id, now)

    def release(self, unit, reservation_id, sale_id, now):  # type: ignore[no-untyped-def]
        return None


class _Reserved(_UnitState):
    label = "reservada"

    def request_reservation(self, unit, reservation_id, customer_id, now):  # type: ignore[no-untyped-def]
        if unit.reservation_id != reservation_id:
            super().request_reservation(unit, reservation_id, customer_id, now)

    def release(self, unit, reservation_id, sale_id, now):  # type: ignore[no-untyped-def]
        if reservation_id == unit.reservation_id:
            unit._apply_released(now)

    def mark_as_sold(self, unit, reservation_id, sale_id, now):  # type: ignore[no-untyped-def]
        if unit.reservation_id != reservation_id:
            raise DomainException("motorcycle.not_reserved_for_sale", "La unidad está reservada para otra operación.")
        unit._apply_sold(sale_id, now)


class _Sold(_UnitState):
    label = "vendida"

    def release(self, unit, reservation_id, sale_id, now):  # type: ignore[no-untyped-def]
        if sale_id is not None and sale_id == unit.sale_id:
            unit._apply_released(now)

    def mark_as_sold(self, unit, reservation_id, sale_id, now):  # type: ignore[no-untyped-def]
        if unit.sale_id != sale_id:
            super().mark_as_sold(unit, reservation_id, sale_id, now)

    def deliver(self, unit, sale_id, owner_id, owner_name, now):  # type: ignore[no-untyped-def]
        if unit.sale_id != sale_id:
            raise DomainException("motorcycle.not_sold_in_sale", "La unidad fue vendida en otra venta.")
        unit._apply_delivered(owner_id, owner_name, now)


class _Delivered(_UnitState):
    label = "entregada"

    def deliver(self, unit, sale_id, owner_id, owner_name, now):  # type: ignore[no-untyped-def]
        if unit.sale_id != sale_id:
            super().deliver(unit, sale_id, owner_id, owner_name, now)


class _External(_UnitState):
    label = "externa"

    def request_reservation(self, unit, reservation_id, customer_id, now):  # type: ignore[no-untyped-def]
        unit._reject_reservation(reservation_id, "Las motos externas no se venden.")


_STATES: dict[UnitStatus, _UnitState] = {
    UnitStatus.AVAILABLE: _Available(),
    UnitStatus.RESERVED: _Reserved(),
    UnitStatus.SOLD: _Sold(),
    UnitStatus.DELIVERED: _Delivered(),
    UnitStatus.EXTERNAL: _External(),
}
