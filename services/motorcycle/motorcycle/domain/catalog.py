"""Catálogo: marcas, modelos y versiones con su ficha técnica."""

from __future__ import annotations

import uuid
from dataclasses import dataclass, fields
from datetime import datetime
from decimal import ROUND_HALF_EVEN, Decimal

from .shared import AggregateRoot, DomainEvent, DomainException, Entity, Guard, new_id


class Brand(AggregateRoot):
    def __init__(self) -> None:
        self.id = new_id()
        self.name = ""
        self.created_at: datetime | None = None

    @classmethod
    def create(cls, name: str, now: datetime) -> Brand:
        brand = cls()
        brand.name = Guard.required(name, "brand.name_required", "El nombre de la marca es obligatorio.")
        brand.created_at = now
        return brand


def _invalid_measure() -> DomainException:
    return DomainException("version.invalid_specs", "Las medidas de la ficha técnica deben ser mayores a cero.")


def _decimal_measure(value: Decimal | None) -> Decimal | None:
    if value is None:
        return None
    if value <= 0:
        raise _invalid_measure()
    return Decimal(value).quantize(Decimal("0.1"), rounding=ROUND_HALF_EVEN)


def _int_measure(value: int | None) -> int | None:
    if value is not None and value <= 0:
        raise _invalid_measure()
    return value


@dataclass(frozen=True)
class TechnicalSpecs:
    """Ficha técnica de una versión (R36). Las medidas, si se informan, son mayores a cero."""

    engine_type: str | None = None
    power_hp: Decimal | None = None
    torque_nm: Decimal | None = None
    transmission: str | None = None
    fuel_system: str | None = None
    cooling: str | None = None
    start_system: str | None = None
    front_brake: str | None = None
    rear_brake: str | None = None
    tires: str | None = None
    fuel_capacity_liters: Decimal | None = None
    weight_kg: Decimal | None = None
    seat_height_mm: int | None = None
    top_speed_kmh: int | None = None
    highlights: str | None = None

    @property
    def is_empty(self) -> bool:
        return all(getattr(self, f.name) is None for f in fields(self))

    @classmethod
    def create(
        cls,
        engine_type: str | None = None,
        power_hp: Decimal | None = None,
        torque_nm: Decimal | None = None,
        transmission: str | None = None,
        fuel_system: str | None = None,
        cooling: str | None = None,
        start_system: str | None = None,
        front_brake: str | None = None,
        rear_brake: str | None = None,
        tires: str | None = None,
        fuel_capacity_liters: Decimal | None = None,
        weight_kg: Decimal | None = None,
        seat_height_mm: int | None = None,
        top_speed_kmh: int | None = None,
        highlights: str | None = None,
    ) -> TechnicalSpecs:
        return cls(
            Guard.optional(engine_type),
            _decimal_measure(power_hp),
            _decimal_measure(torque_nm),
            Guard.optional(transmission),
            Guard.optional(fuel_system),
            Guard.optional(cooling),
            Guard.optional(start_system),
            Guard.optional(front_brake),
            Guard.optional(rear_brake),
            Guard.optional(tires),
            _decimal_measure(fuel_capacity_liters),
            _decimal_measure(weight_kg),
            _int_measure(seat_height_mm),
            _int_measure(top_speed_kmh),
            Guard.optional(highlights),
        )


EMPTY_SPECS = TechnicalSpecs()


@dataclass(frozen=True)
class VersionSpecsUpdated(DomainEvent):
    model_id: uuid.UUID
    version_id: uuid.UUID


class MotorcycleVersion(Entity):
    def __init__(self) -> None:
        self.id = new_id()
        self.model_id: uuid.UUID | None = None
        self.name = ""
        self.engine_cc = 0
        self.base_price = Decimal("0")
        self.specs = EMPTY_SPECS

    @classmethod
    def create(cls, model_id: uuid.UUID, name: str, engine_cc: int, base_price: Decimal) -> MotorcycleVersion:
        version = cls()
        version.model_id = model_id
        version.name = name
        version.engine_cc = engine_cc
        version.base_price = base_price
        version.specs = EMPTY_SPECS
        return version


class MotorcycleModel(AggregateRoot):
    def __init__(self) -> None:
        self.id = new_id()
        self.brand_id: uuid.UUID | None = None
        self.name = ""
        self.category: str | None = None
        self.created_at: datetime | None = None
        self.versions: list[MotorcycleVersion] = []

    @classmethod
    def create(cls, brand_id: uuid.UUID, name: str, category: str | None, now: datetime) -> MotorcycleModel:
        model = cls()
        model.brand_id = brand_id
        model.name = Guard.required(name, "model.name_required", "El nombre del modelo es obligatorio.")
        model.category = Guard.optional(category)
        model.created_at = now
        return model

    def add_version(self, name: str, engine_cc: int, base_price: Decimal) -> MotorcycleVersion:
        version_name = Guard.required(name, "version.name_required", "El nombre de la versión es obligatorio.")
        if any(v.name.lower() == version_name.lower() for v in self.versions):
            raise DomainException("version.name_taken", "El modelo ya tiene una versión con ese nombre.")
        version = MotorcycleVersion.create(
            self.id,
            version_name,
            Guard.positive(engine_cc, "version.invalid_engine", "La cilindrada debe ser mayor a cero."),
            Guard.not_negative(base_price, "version.invalid_price", "El precio base no puede ser negativo."),
        )
        self.versions.append(version)
        return version

    def update_version_specs(self, version_id: uuid.UUID, specs: TechnicalSpecs) -> None:
        version = self.get_version(version_id)
        if version.specs == specs:
            return
        version.specs = specs
        self._raise(VersionSpecsUpdated(self.id, version_id))

    def get_version(self, version_id: uuid.UUID) -> MotorcycleVersion:
        for version in self.versions:
            if version.id == version_id:
                return version
        raise DomainException("version.not_found", "La versión no pertenece a este modelo.")
