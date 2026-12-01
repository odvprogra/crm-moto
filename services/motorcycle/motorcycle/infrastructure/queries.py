"""Lecturas con SQL directo (el equivalente a Dapper en .NET). Devuelven DTOs en camelCase."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime
from typing import Any

from ..application.queries import Datasheet, SpecsView, UnitFilter
from ..application.shared import PageRequest, like_pattern, paged_list
from .database import Reader

SPEC_COLUMNS = """
    v.spec_engine_type, v.spec_power_hp, v.spec_torque_nm, v.spec_transmission, v.spec_fuel_system, v.spec_cooling,
    v.spec_start_system, v.spec_front_brake, v.spec_rear_brake, v.spec_tires, v.spec_fuel_capacity_liters, v.spec_weight_kg,
    v.spec_seat_height_mm, v.spec_top_speed_kmh, v.spec_highlights"""


def _specs(row: dict[str, Any]) -> SpecsView:
    return SpecsView(
        row["spec_engine_type"],
        row["spec_power_hp"],
        row["spec_torque_nm"],
        row["spec_transmission"],
        row["spec_fuel_system"],
        row["spec_cooling"],
        row["spec_start_system"],
        row["spec_front_brake"],
        row["spec_rear_brake"],
        row["spec_tires"],
        row["spec_fuel_capacity_liters"],
        row["spec_weight_kg"],
        row["spec_seat_height_mm"],
        row["spec_top_speed_kmh"],
        row["spec_highlights"],
    )


class SqlCatalogQueries:
    def __init__(self, reader: Reader) -> None:
        self._reader = reader

    async def list_brands(self) -> list[dict[str, Any]]:
        rows = await self._reader.all(
            """
            SELECT b.id, b.name, count(m.id)::int AS model_count
            FROM brands b LEFT JOIN models m ON m.brand_id = b.id
            GROUP BY b.id, b.name
            ORDER BY b.name"""
        )
        return [{"id": r["id"], "name": r["name"], "modelCount": r["model_count"]} for r in rows]

    async def list_models(self, brand_id: uuid.UUID | None) -> list[dict[str, Any]]:
        return await self._load_models("(CAST(:brand_id AS uuid) IS NULL OR m.brand_id = :brand_id)", brand_id=brand_id)

    async def get_model(self, model_id: uuid.UUID) -> dict[str, Any] | None:
        found = await self._load_models("m.id = :model_id", model_id=model_id)
        return found[0] if found else None

    async def availability(self) -> list[dict[str, Any]]:
        rows = await self._reader.all(
            """
            SELECT v.id AS version_id, b.name AS brand, m.name AS model, v.name AS version, v.base_price,
                   count(u.id) FILTER (WHERE u.status = 'available')::int AS available
            FROM versions v
            JOIN models m ON m.id = v.model_id
            JOIN brands b ON b.id = m.brand_id
            LEFT JOIN units u ON u.version_id = v.id
            GROUP BY v.id, b.name, m.name, v.name, v.base_price
            ORDER BY b.name, m.name, v.name"""
        )
        return [
            {
                "versionId": r["version_id"],
                "brand": r["brand"],
                "model": r["model"],
                "version": r["version"],
                "basePrice": r["base_price"],
                "available": r["available"],
            }
            for r in rows
        ]

    async def _load_models(self, condition: str, **params: Any) -> list[dict[str, Any]]:
        model_rows = await self._reader.all(
            f"""
            SELECT m.id, m.brand_id, b.name AS brand_name, m.name, m.category
            FROM models m JOIN brands b ON b.id = m.brand_id
            WHERE {condition}
            ORDER BY b.name, m.name""",
            **params,
        )
        if not model_rows:
            return []
        version_rows = await self._reader.all(
            f"""
            SELECT v.id, v.model_id, v.name, v.engine_cc, v.base_price, {SPEC_COLUMNS},
                   (SELECT count(*)::int FROM units u WHERE u.version_id = v.id AND u.status = 'available') AS available_units
            FROM versions v
            WHERE v.model_id = ANY(:model_ids)
            ORDER BY v.name""",
            model_ids=[r["id"] for r in model_rows],
        )
        return [
            {
                "id": m["id"],
                "brandId": m["brand_id"],
                "brandName": m["brand_name"],
                "name": m["name"],
                "category": m["category"],
                "versions": [
                    {
                        "id": v["id"],
                        "name": v["name"],
                        "engineCc": v["engine_cc"],
                        "basePrice": v["base_price"],
                        "availableUnits": v["available_units"],
                        "specs": _specs(v).to_dto(),
                    }
                    for v in version_rows
                    if v["model_id"] == m["id"]
                ],
            }
            for m in model_rows
        ]


UNIT_COLUMNS = """
    id, origin, version_id, vin, serial_number, brand, model, version_name, color, year, price, status,
    owner_id, owner_name, reservation_id, sale_id, created_at, updated_at"""


def _unit(row: dict[str, Any]) -> dict[str, Any]:
    description = " ".join(
        part for part in (row["brand"], row["model"], row["version_name"], str(row["year"])) if part and str(part).strip()
    )
    return {
        "id": row["id"],
        "origin": row["origin"],
        "versionId": row["version_id"],
        "vin": row["vin"],
        "serialNumber": row["serial_number"],
        "identifier": row["vin"] or row["serial_number"] or "",
        "brand": row["brand"],
        "model": row["model"],
        "versionName": row["version_name"],
        "description": description,
        "color": row["color"],
        "year": row["year"],
        "price": row["price"],
        "status": row["status"],
        "ownerId": row["owner_id"],
        "ownerName": row["owner_name"],
        "reservationId": row["reservation_id"],
        "saleId": row["sale_id"],
        "createdAt": row["created_at"],
        "updatedAt": row["updated_at"],
    }


class SqlUnitQueries:
    def __init__(self, reader: Reader) -> None:
        self._reader = reader

    async def list(self, page: PageRequest, unit_filter: UnitFilter) -> dict[str, Any]:
        condition = """
            WHERE (CAST(:status AS text) IS NULL OR status = :status)
              AND (CAST(:origin AS text) IS NULL OR origin = :origin)
              AND (CAST(:version_id AS uuid) IS NULL OR version_id = :version_id)
              AND (CAST(:owner_id AS uuid) IS NULL OR owner_id = :owner_id)
              AND (CAST(:search AS text) IS NULL OR vin ILIKE :search OR serial_number ILIKE :search
                   OR brand ILIKE :search OR model ILIKE :search OR owner_name ILIKE :search)"""
        params = {
            "status": unit_filter.status,
            "origin": unit_filter.origin,
            "version_id": unit_filter.version_id,
            "owner_id": unit_filter.owner_id,
            "search": like_pattern(unit_filter.search),
        }
        total = await self._reader.scalar(f"SELECT count(*)::int FROM units {condition}", **params)
        rows = await self._reader.all(
            f"SELECT {UNIT_COLUMNS} FROM units {condition} ORDER BY brand, model, created_at DESC LIMIT :limit OFFSET :offset",
            **params,
            limit=page.size,
            offset=page.offset,
        )
        return paged_list([_unit(r) for r in rows], page, int(total or 0))

    async def get(self, unit_id: uuid.UUID) -> dict[str, Any] | None:
        row = await self._reader.one(f"SELECT {UNIT_COLUMNS} FROM units WHERE id = :id", id=unit_id)
        return None if row is None else _unit(row)

    async def by_identifier(self, identifier: str) -> dict[str, Any] | None:
        row = await self._reader.one(
            f"SELECT {UNIT_COLUMNS} FROM units WHERE vin = :identifier OR serial_number = :identifier",
            identifier=identifier.strip().upper(),
        )
        return None if row is None else _unit(row)


CATALOG_COLUMNS = f"""
    v.id AS version_id, b.name AS brand, m.name AS model, m.category, v.name AS version, v.engine_cc, {SPEC_COLUMNS}"""


def _datasheet(row: dict[str, Any]) -> Datasheet:
    return Datasheet(
        row["version_id"],
        row["brand"],
        row["model"],
        row["category"],
        row["version"],
        row["engine_cc"],
        row["price"],
        row["unit_id"],
        row["vin"],
        row["color"],
        row["year"],
        row["status"],
        _specs(row),
        datetime.now(UTC),
    )


class SqlDatasheetQueries:
    def __init__(self, reader: Reader) -> None:
        self._reader = reader

    async def for_unit(self, unit_id: uuid.UUID) -> Datasheet | None:
        row = await self._reader.one(
            f"""
            SELECT {CATALOG_COLUMNS}, coalesce(u.price, v.base_price) AS price, u.id AS unit_id, u.vin, u.color, u.year, u.status
            FROM units u
            JOIN versions v ON v.id = u.version_id
            JOIN models m ON m.id = v.model_id
            JOIN brands b ON b.id = m.brand_id
            WHERE u.id = :id""",
            id=unit_id,
        )
        return None if row is None else _datasheet(row)

    async def for_version(self, model_id: uuid.UUID, version_id: uuid.UUID) -> Datasheet | None:
        row = await self._reader.one(
            f"""
            SELECT {CATALOG_COLUMNS}, v.base_price AS price, NULL::uuid AS unit_id, NULL AS vin, NULL AS color,
                   NULL::int AS year, NULL AS status
            FROM versions v
            JOIN models m ON m.id = v.model_id
            JOIN brands b ON b.id = m.brand_id
            WHERE v.id = :version_id AND m.id = :model_id""",
            version_id=version_id,
            model_id=model_id,
        )
        return None if row is None else _datasheet(row)
