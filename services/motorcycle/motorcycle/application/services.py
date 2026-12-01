"""Casos de uso de escritura de Motorcycle: catálogo, unidades, ficha técnica y comandos de Sales."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from decimal import Decimal
from typing import Any, Protocol

from ..domain.catalog import Brand, MotorcycleModel, TechnicalSpecs, VersionSpecsUpdated
from ..domain.shared import DomainEvent
from ..domain.units import (
    MotorcycleReleased,
    MotorcycleReservationRejected,
    MotorcycleReserved,
    MotorcycleSold,
    MotorcycleUnit,
    OwnerAssigned,
    SerialNumber,
    UnitOrigin,
    Vin,
    VersionSnapshot,
)
from . import contracts
from .shared import (
    Clock,
    ConflictError,
    IntegrationMessage,
    MessageBus,
    NotFoundError,
    UnitOfWork,
    Validator,
    is_blank,
    max_length,
)

# Puertos


class BrandRepository(Protocol):
    async def get(self, brand_id: uuid.UUID) -> Brand | None: ...
    async def name_exists(self, name: str) -> bool: ...
    def add(self, brand: Brand) -> None: ...


class ModelRepository(Protocol):
    async def get(self, model_id: uuid.UUID) -> MotorcycleModel | None: ...
    async def find_by_version(self, version_id: uuid.UUID) -> MotorcycleModel | None: ...
    async def name_exists(self, brand_id: uuid.UUID, name: str) -> bool: ...
    def add(self, model: MotorcycleModel) -> None: ...


class UnitRepository(Protocol):
    async def get(self, unit_id: uuid.UUID) -> MotorcycleUnit | None: ...
    async def vin_exists(self, vin: Vin) -> bool: ...
    async def serial_number_exists(self, serial_number: SerialNumber) -> bool: ...
    def add(self, unit: MotorcycleUnit) -> None: ...


class CatalogErrors:
    @staticmethod
    def brand_not_found() -> NotFoundError:
        return NotFoundError("brand.not_found", "La marca no existe.")

    @staticmethod
    def model_not_found() -> NotFoundError:
        return NotFoundError("model.not_found", "El modelo no existe.")

    @staticmethod
    def version_not_found() -> NotFoundError:
        return NotFoundError("version.not_found", "La versión no existe.")


class UnitErrors:
    @staticmethod
    def not_found() -> NotFoundError:
        return NotFoundError("motorcycle.not_found", "La moto no existe.")


class DatasheetErrors:
    @staticmethod
    def not_available() -> NotFoundError:
        return NotFoundError(
            "motorcycle.datasheet_unavailable",
            "Esta moto no tiene ficha técnica: es externa o su versión no existe en el catálogo.",
        )


@dataclass(frozen=True)
class SpecsInput:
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

    def to_domain(self) -> TechnicalSpecs:
        return TechnicalSpecs.create(
            self.engine_type,
            self.power_hp,
            self.torque_nm,
            self.transmission,
            self.fuel_system,
            self.cooling,
            self.start_system,
            self.front_brake,
            self.rear_brake,
            self.tires,
            self.fuel_capacity_liters,
            self.weight_kg,
            self.seat_height_mm,
            self.top_speed_kmh,
            self.highlights,
        )


class MotorcycleService:
    def __init__(
        self,
        brands: BrandRepository,
        models: ModelRepository,
        units: UnitRepository,
        bus: MessageBus,
        unit_of_work: UnitOfWork,
        clock: Clock,
    ) -> None:
        self._brands = brands
        self._models = models
        self._units = units
        self._bus = bus
        self._uow = unit_of_work
        self._clock = clock

    # Catálogo

    async def register_brand(self, name: str | None) -> uuid.UUID:
        Validator().check(
            not is_blank(name) and max_length(name, 60), "name", "El nombre de la marca es obligatorio (máximo 60 caracteres)."
        ).throw_if_invalid()

        async def work() -> uuid.UUID:
            if await self._brands.name_exists(name.strip()):  # type: ignore[union-attr]
                raise ConflictError("brand.name_taken", "Ya existe una marca con ese nombre.")
            brand = Brand.create(name, self._clock.now())  # type: ignore[arg-type]
            self._brands.add(brand)
            return brand.id

        return await self._uow.run(work)

    async def register_model(self, brand_id: uuid.UUID | None, name: str | None, category: str | None) -> uuid.UUID:
        (
            Validator()
            .check(brand_id is not None, "brandId", "Indica la marca.")
            .check(not is_blank(name) and max_length(name, 80), "name", "El nombre del modelo es obligatorio (máximo 80 caracteres).")
            .check(max_length(category, 40), "category", "La categoría admite hasta 40 caracteres.")
            .throw_if_invalid()
        )

        async def work() -> uuid.UUID:
            if await self._brands.get(brand_id) is None:  # type: ignore[arg-type]
                raise CatalogErrors.brand_not_found()
            if await self._models.name_exists(brand_id, name.strip()):  # type: ignore[arg-type, union-attr]
                raise ConflictError("model.name_taken", "La marca ya tiene un modelo con ese nombre.")
            model = MotorcycleModel.create(brand_id, name, category, self._clock.now())  # type: ignore[arg-type]
            self._models.add(model)
            return model.id

        return await self._uow.run(work)

    async def add_version(self, model_id: uuid.UUID, name: str | None, engine_cc: int, base_price: Decimal) -> uuid.UUID:
        (
            Validator()
            .check(not is_blank(name) and max_length(name, 60), "name", "El nombre de la versión es obligatorio (máximo 60 caracteres).")
            .check(engine_cc > 0, "engineCc", "La cilindrada debe ser mayor a cero.")
            .check(base_price >= 0, "basePrice", "El precio base no puede ser negativo.")
            .throw_if_invalid()
        )

        async def work() -> uuid.UUID:
            model = await self._models.get(model_id)
            if model is None:
                raise CatalogErrors.model_not_found()
            return model.add_version(name, engine_cc, base_price).id  # type: ignore[arg-type]

        return await self._uow.run(work)

    async def update_version_specs(self, model_id: uuid.UUID, version_id: uuid.UUID, specs: SpecsInput) -> None:
        limits = [
            (specs.engine_type, 80, "specs.engineType", "El tipo de motor admite hasta 80 caracteres."),
            (specs.transmission, 60, "specs.transmission", "La transmisión admite hasta 60 caracteres."),
            (specs.fuel_system, 60, "specs.fuelSystem", "La alimentación admite hasta 60 caracteres."),
            (specs.cooling, 40, "specs.cooling", "La refrigeración admite hasta 40 caracteres."),
            (specs.start_system, 40, "specs.startSystem", "El arranque admite hasta 40 caracteres."),
            (specs.front_brake, 80, "specs.frontBrake", "El freno delantero admite hasta 80 caracteres."),
            (specs.rear_brake, 80, "specs.rearBrake", "El freno trasero admite hasta 80 caracteres."),
            (specs.tires, 80, "specs.tires", "Los neumáticos admiten hasta 80 caracteres."),
            (specs.highlights, 1000, "specs.highlights", "El equipamiento destacado admite hasta 1000 caracteres."),
        ]
        validator = Validator()
        for value, limit, field_name, message in limits:
            validator.check(max_length(value, limit), field_name, message)
        validator.throw_if_invalid()

        async def work() -> None:
            model = await self._models.get(model_id)
            if model is None:
                raise CatalogErrors.model_not_found()
            model.update_version_specs(version_id, specs.to_domain())

        await self._uow.run(work)

    # Unidades

    async def register_unit(
        self, version_id: uuid.UUID | None, vin: str | None, color: str | None, year: int, price: Decimal | None
    ) -> uuid.UUID:
        (
            Validator()
            .check(version_id is not None, "versionId", "Indica la versión.")
            .check(not is_blank(vin), "vin", "El VIN es obligatorio.")
            .check(not is_blank(color) and max_length(color, 40), "color", "El color es obligatorio (máximo 40 caracteres).")
            .check(price is None or price >= 0, "price", "El precio no puede ser negativo.")
            .throw_if_invalid()
        )

        async def work() -> uuid.UUID:
            model = await self._models.find_by_version(version_id)  # type: ignore[arg-type]
            if model is None:
                raise CatalogErrors.version_not_found()
            brand = await self._brands.get(model.brand_id)  # type: ignore[arg-type]
            if brand is None:
                raise CatalogErrors.brand_not_found()
            version = model.get_version(version_id)  # type: ignore[arg-type]
            parsed_vin = Vin.create(vin)
            if await self._units.vin_exists(parsed_vin):
                raise ConflictError("motorcycle.vin_taken", "Ya existe una moto registrada con ese VIN.")
            snapshot = VersionSnapshot(version.id, brand.name, model.name, version.name, version.base_price)
            unit = MotorcycleUnit.register_dealer_unit(snapshot, parsed_vin, color, year, price, self._clock.now())  # type: ignore[arg-type]
            self._units.add(unit)
            return unit.id

        return await self._uow.run(work)

    async def register_external(
        self,
        vin: str | None,
        serial_number: str | None,
        brand: str | None,
        model: str | None,
        year: int,
        color: str | None,
        owner_id: uuid.UUID | None,
        owner_name: str | None,
    ) -> uuid.UUID:
        (
            Validator()
            .check(not is_blank(brand) and max_length(brand, 60), "brand", "La marca es obligatoria.")
            .check(not is_blank(model) and max_length(model, 80), "model", "El modelo es obligatorio.")
            .check(not is_blank(color) and max_length(color, 40), "color", "El color es obligatorio.")
            .check(owner_id is not None, "ownerId", "Indica el propietario.")
            .check(not is_blank(owner_name) and max_length(owner_name, 120), "ownerName", "El nombre del propietario es obligatorio.")
            .throw_if_invalid()
        )

        async def work() -> uuid.UUID:
            parsed_vin = None if is_blank(vin) else Vin.create(vin)
            serial = None if is_blank(serial_number) else SerialNumber.create(serial_number)
            if parsed_vin is not None and await self._units.vin_exists(parsed_vin):
                raise ConflictError("motorcycle.vin_taken", "Ya existe una moto registrada con ese VIN.")
            if serial is not None and await self._units.serial_number_exists(serial):
                raise ConflictError("motorcycle.serial_number_taken", "Ya existe una moto registrada con ese número de serie.")
            unit = MotorcycleUnit.register_external(
                parsed_vin, serial, brand, model, year, color, owner_id, owner_name, self._clock.now()  # type: ignore[arg-type]
            )
            self._units.add(unit)
            return unit.id

        return await self._uow.run(work)

    # Comandos que envía Sales (saga de venta)

    async def request_reservation(self, unit_id: uuid.UUID, reservation_id: uuid.UUID, customer_id: uuid.UUID) -> None:
        async def work() -> None:
            unit = await self._units.get(unit_id)
            if unit is None:
                await self._bus.publish(contracts.motorcycle_reservation_rejected(unit_id, reservation_id, "La unidad no existe."))
            else:
                unit.request_reservation(reservation_id, customer_id, self._clock.now())

        await self._uow.run(work)

    async def release(self, unit_id: uuid.UUID, reservation_id: uuid.UUID | None, sale_id: uuid.UUID | None) -> None:
        await self._change_unit(unit_id, lambda unit: unit.release(reservation_id, sale_id, self._clock.now()))

    async def mark_as_sold(self, unit_id: uuid.UUID, reservation_id: uuid.UUID, sale_id: uuid.UUID) -> None:
        await self._change_unit(unit_id, lambda unit: unit.mark_as_sold(reservation_id, sale_id, self._clock.now()))

    async def deliver(self, unit_id: uuid.UUID, sale_id: uuid.UUID, customer_id: uuid.UUID, customer_name: str) -> None:
        await self._change_unit(unit_id, lambda unit: unit.deliver(sale_id, customer_id, customer_name, self._clock.now()))

    async def _change_unit(self, unit_id: uuid.UUID, action: Any) -> None:
        async def work() -> None:
            unit = await self._units.get(unit_id)
            if unit is None:
                raise UnitErrors.not_found()
            action(unit)

        await self._uow.run(work)


def to_integration_message(event: DomainEvent) -> IntegrationMessage | None:
    """Traductor de eventos de dominio a eventos de integración (MotorcycleIntegrationEvents en .NET)."""
    if isinstance(event, MotorcycleReserved):
        return contracts.motorcycle_reserved(event.unit_id, event.reservation_id, event.vin)
    if isinstance(event, MotorcycleReservationRejected):
        return contracts.motorcycle_reservation_rejected(event.unit_id, event.reservation_id, event.reason)
    if isinstance(event, MotorcycleReleased):
        return contracts.motorcycle_released(event.unit_id, event.reservation_id, event.sale_id)
    if isinstance(event, MotorcycleSold):
        return contracts.motorcycle_sold(event.unit_id, event.sale_id, event.vin)
    if isinstance(event, OwnerAssigned):
        return contracts.owner_assigned(
            event.unit_id,
            event.vin,
            event.serial_number,
            "dealer" if event.origin == UnitOrigin.DEALER else "external",
            event.brand,
            event.model,
            event.year,
            event.color,
            event.owner_id,
            event.owner_name,
            event.sale_id,
        )
    if isinstance(event, VersionSpecsUpdated):
        return None
    return None
