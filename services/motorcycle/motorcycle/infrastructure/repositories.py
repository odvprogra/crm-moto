"""Repositorios de escritura con SQLAlchemy: cargan agregados y los registran en la unidad de trabajo."""

from __future__ import annotations

import uuid

from sqlalchemy import exists, func, select

from ..domain.catalog import Brand, MotorcycleModel, MotorcycleVersion
from ..domain.units import MotorcycleUnit, SerialNumber, Vin
from .database import SqlAlchemyUnitOfWork
from .mapping import brands, models, units, versions


class SqlBrandRepository:
    def __init__(self, uow: SqlAlchemyUnitOfWork) -> None:
        self._uow = uow

    async def get(self, brand_id: uuid.UUID) -> Brand | None:
        brand = await self._uow.session.get(Brand, brand_id)
        if brand is not None:
            self._uow.track(brand)
        return brand

    async def name_exists(self, name: str) -> bool:
        query = select(exists().where(func.lower(brands.c.name) == name.lower()))
        return bool(await self._uow.session.scalar(query))

    def add(self, brand: Brand) -> None:
        self._uow.session.add(brand)
        self._uow.track(brand)


class SqlModelRepository:
    def __init__(self, uow: SqlAlchemyUnitOfWork) -> None:
        self._uow = uow

    async def get(self, model_id: uuid.UUID) -> MotorcycleModel | None:
        model = await self._uow.session.get(MotorcycleModel, model_id)
        if model is not None:
            self._uow.track(model)
        return model

    async def find_by_version(self, version_id: uuid.UUID) -> MotorcycleModel | None:
        query = select(MotorcycleModel).where(
            exists().where((versions.c.model_id == models.c.id) & (versions.c.id == version_id))
        )
        model = (await self._uow.session.scalars(query)).first()
        if model is not None:
            self._uow.track(model)
        return model

    async def name_exists(self, brand_id: uuid.UUID, name: str) -> bool:
        query = select(exists().where((models.c.brand_id == brand_id) & (func.lower(models.c.name) == name.lower())))
        return bool(await self._uow.session.scalar(query))

    def add(self, model: MotorcycleModel) -> None:
        self._uow.session.add(model)
        self._uow.track(model)


class SqlUnitRepository:
    def __init__(self, uow: SqlAlchemyUnitOfWork) -> None:
        self._uow = uow

    async def get(self, unit_id: uuid.UUID) -> MotorcycleUnit | None:
        unit = await self._uow.session.get(MotorcycleUnit, unit_id)
        if unit is not None:
            self._uow.track(unit)
        return unit

    async def vin_exists(self, vin: Vin) -> bool:
        return bool(await self._uow.session.scalar(select(exists().where(units.c.vin == vin))))

    async def serial_number_exists(self, serial_number: SerialNumber) -> bool:
        return bool(await self._uow.session.scalar(select(exists().where(units.c.serial_number == serial_number))))

    def add(self, unit: MotorcycleUnit) -> None:
        self._uow.session.add(unit)
        self._uow.track(unit)


__all__ = ["SqlBrandRepository", "SqlModelRepository", "SqlUnitRepository", "MotorcycleVersion"]
