"""
Mapeo imperativo de SQLAlchemy: las clases del dominio no importan SQLAlchemy (regla 2). Las tablas
son las mismas que creó la versión .NET.
"""

from __future__ import annotations

from typing import Any

from sqlalchemy import (
    Column,
    Enum,
    ForeignKey,
    Integer,
    MetaData,
    Numeric,
    String,
    Table,
    TypeDecorator,
)
from sqlalchemy.dialects.postgresql import TIMESTAMP, UUID
from sqlalchemy.orm import composite, registry, relationship

from ..domain.catalog import Brand, MotorcycleModel, MotorcycleVersion, TechnicalSpecs
from ..domain.units import MotorcycleUnit, SerialNumber, UnitOrigin, UnitStatus, Vin

metadata = MetaData()
mapper_registry = registry(metadata=metadata)

TIMESTAMPTZ = TIMESTAMP(timezone=True)


class VinType(TypeDecorator[Vin]):
    impl = String(17)
    cache_ok = True

    def process_bind_param(self, value: Any, dialect: Any) -> str | None:
        return None if value is None else value.value

    def process_result_value(self, value: Any, dialect: Any) -> Vin | None:
        return None if value is None else Vin.create(value)


class SerialNumberType(TypeDecorator[SerialNumber]):
    impl = String(30)
    cache_ok = True

    def process_bind_param(self, value: Any, dialect: Any) -> str | None:
        return None if value is None else value.value

    def process_result_value(self, value: Any, dialect: Any) -> SerialNumber | None:
        return None if value is None else SerialNumber.create(value)


def _snake_enum(enum_class: type) -> Enum:
    return Enum(enum_class, native_enum=False, length=20, values_callable=lambda e: [m.value for m in e], validate_strings=True)


brands = Table(
    "brands",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True),
    Column("name", String(60), nullable=False),
    Column("created_at", TIMESTAMPTZ, nullable=False),
)

models = Table(
    "models",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True),
    Column("brand_id", UUID(as_uuid=True), ForeignKey("brands.id"), nullable=False),
    Column("name", String(80), nullable=False),
    Column("category", String(40)),
    Column("created_at", TIMESTAMPTZ, nullable=False),
)

versions = Table(
    "versions",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True),
    Column("model_id", UUID(as_uuid=True), ForeignKey("models.id"), nullable=False),
    Column("name", String(60), nullable=False),
    Column("engine_cc", Integer, nullable=False),
    Column("base_price", Numeric(12, 2), nullable=False),
    Column("spec_engine_type", String(80)),
    Column("spec_power_hp", Numeric(6, 1)),
    Column("spec_torque_nm", Numeric(6, 1)),
    Column("spec_transmission", String(60)),
    Column("spec_fuel_system", String(60)),
    Column("spec_cooling", String(40)),
    Column("spec_start_system", String(40)),
    Column("spec_front_brake", String(80)),
    Column("spec_rear_brake", String(80)),
    Column("spec_tires", String(80)),
    Column("spec_fuel_capacity_liters", Numeric(5, 1)),
    Column("spec_weight_kg", Numeric(6, 1)),
    Column("spec_seat_height_mm", Integer),
    Column("spec_top_speed_kmh", Integer),
    Column("spec_highlights", String(1000)),
)

units = Table(
    "units",
    metadata,
    Column("id", UUID(as_uuid=True), primary_key=True),
    Column("origin", _snake_enum(UnitOrigin), nullable=False),
    Column("version_id", UUID(as_uuid=True)),
    Column("vin", VinType()),
    Column("serial_number", SerialNumberType()),
    Column("brand", String(60), nullable=False),
    Column("model", String(80), nullable=False),
    Column("version_name", String(60)),
    Column("color", String(40), nullable=False),
    Column("year", Integer, nullable=False),
    Column("price", Numeric(12, 2)),
    Column("status", _snake_enum(UnitStatus), nullable=False),
    Column("owner_id", UUID(as_uuid=True)),
    Column("owner_name", String(120)),
    Column("reservation_id", UUID(as_uuid=True)),
    Column("customer_id", UUID(as_uuid=True)),
    Column("sale_id", UUID(as_uuid=True)),
    Column("row_version", Integer, nullable=False),
    Column("created_at", TIMESTAMPTZ, nullable=False),
    Column("updated_at", TIMESTAMPTZ, nullable=False),
)

_mapped = False


def map_domain() -> None:
    """Asocia las clases del dominio con sus tablas. Se llama una sola vez al arrancar."""
    global _mapped
    if _mapped:
        return
    _mapped = True

    mapper_registry.map_imperatively(Brand, brands)
    mapper_registry.map_imperatively(
        MotorcycleVersion,
        versions,
        properties={
            "specs": composite(
                TechnicalSpecs,
                versions.c.spec_engine_type,
                versions.c.spec_power_hp,
                versions.c.spec_torque_nm,
                versions.c.spec_transmission,
                versions.c.spec_fuel_system,
                versions.c.spec_cooling,
                versions.c.spec_start_system,
                versions.c.spec_front_brake,
                versions.c.spec_rear_brake,
                versions.c.spec_tires,
                versions.c.spec_fuel_capacity_liters,
                versions.c.spec_weight_kg,
                versions.c.spec_seat_height_mm,
                versions.c.spec_top_speed_kmh,
                versions.c.spec_highlights,
            ),
        },
    )
    mapper_registry.map_imperatively(
        MotorcycleModel,
        models,
        properties={
            "versions": relationship(MotorcycleVersion, cascade="all, delete-orphan", lazy="selectin", order_by=versions.c.name),
        },
    )
    # row_version la incrementa el dominio en cada transición; SQLAlchemy la usa como token de
    # concurrencia (UPDATE ... WHERE row_version = <valor leído>), igual que EF Core.
    mapper_registry.map_imperatively(
        MotorcycleUnit,
        units,
        version_id_col=units.c.row_version,
        version_id_generator=False,
    )
