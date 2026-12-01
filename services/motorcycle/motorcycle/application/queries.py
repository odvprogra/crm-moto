"""Puertos de lectura (CQRS ligero) y la ficha técnica que se muestra o se imprime en PDF."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from decimal import Decimal
from typing import Any, Protocol

from .shared import PageRequest


@dataclass(frozen=True)
class SpecsView:
    engine_type: str | None
    power_hp: Decimal | None
    torque_nm: Decimal | None
    transmission: str | None
    fuel_system: str | None
    cooling: str | None
    start_system: str | None
    front_brake: str | None
    rear_brake: str | None
    tires: str | None
    fuel_capacity_liters: Decimal | None
    weight_kg: Decimal | None
    seat_height_mm: int | None
    top_speed_kmh: int | None
    highlights: str | None

    def has_no_data(self) -> bool:
        return all(value is None for value in self.__dict__.values())

    def to_dto(self) -> dict[str, Any]:
        return {
            "engineType": self.engine_type,
            "powerHp": self.power_hp,
            "torqueNm": self.torque_nm,
            "transmission": self.transmission,
            "fuelSystem": self.fuel_system,
            "cooling": self.cooling,
            "startSystem": self.start_system,
            "frontBrake": self.front_brake,
            "rearBrake": self.rear_brake,
            "tires": self.tires,
            "fuelCapacityLiters": self.fuel_capacity_liters,
            "weightKg": self.weight_kg,
            "seatHeightMm": self.seat_height_mm,
            "topSpeedKmh": self.top_speed_kmh,
            "highlights": self.highlights,
        }


@dataclass(frozen=True)
class Datasheet:
    version_id: uuid.UUID
    brand: str
    model: str
    category: str | None
    version: str
    engine_cc: int
    price: Decimal
    unit_id: uuid.UUID | None
    vin: str | None
    color: str | None
    year: int | None
    status: str | None
    specs: SpecsView
    generated_at: datetime

    @property
    def title(self) -> str:
        return f"{self.brand} {self.model} {self.version}"

    def to_dto(self) -> dict[str, Any]:
        return {
            "versionId": self.version_id,
            "brand": self.brand,
            "model": self.model,
            "category": self.category,
            "version": self.version,
            "engineCc": self.engine_cc,
            "price": self.price,
            "unitId": self.unit_id,
            "vin": self.vin,
            "color": self.color,
            "year": self.year,
            "status": self.status,
            "specs": self.specs.to_dto(),
            "generatedAt": self.generated_at,
            "title": self.title,
        }

    def file_name(self) -> str:
        words = f"ficha {self.brand} {self.model} {self.version} {self.vin or ''}".split()
        return "-".join(words).lower() + ".pdf"


class DatasheetRenderer(Protocol):
    def render(self, datasheet: Datasheet) -> bytes: ...


class CatalogQueries(Protocol):
    async def list_brands(self) -> list[dict[str, Any]]: ...
    async def list_models(self, brand_id: uuid.UUID | None) -> list[dict[str, Any]]: ...
    async def get_model(self, model_id: uuid.UUID) -> dict[str, Any] | None: ...
    async def availability(self) -> list[dict[str, Any]]: ...


@dataclass(frozen=True)
class UnitFilter:
    status: str | None
    origin: str | None
    version_id: uuid.UUID | None
    owner_id: uuid.UUID | None
    search: str | None


class UnitQueries(Protocol):
    async def list(self, page: PageRequest, unit_filter: UnitFilter) -> dict[str, Any]: ...
    async def get(self, unit_id: uuid.UUID) -> dict[str, Any] | None: ...
    async def by_identifier(self, identifier: str) -> dict[str, Any] | None: ...


class DatasheetQueries(Protocol):
    async def for_unit(self, unit_id: uuid.UUID) -> Datasheet | None: ...
    async def for_version(self, model_id: uuid.UUID, version_id: uuid.UUID) -> Datasheet | None: ...
