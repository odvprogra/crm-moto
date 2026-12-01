"""
Contratos de integración de Motorcycle. Copia de shared/MotoFlow.Contracts/Motorcycles.cs; los
nombres y campos salen del catálogo de Diagrama_Arquitectura.md §5.
"""

from __future__ import annotations

import uuid
from typing import Any

from .shared import IntegrationMessage

MOTORCYCLES = "MotoFlow.Contracts.Motorcycles:"


class MotorcycleQueues:
    """Colas de los comandos que Sales le envía a Motorcycle (§5.2)."""

    RESERVE_UNIT = "motorcycle-reserve-unit"
    RELEASE_UNIT = "motorcycle-release-unit"
    MARK_UNIT_AS_SOLD = "motorcycle-mark-unit-as-sold"
    DELIVER_UNIT = "motorcycle-deliver-unit"


def _id(value: uuid.UUID | None) -> str | None:
    return None if value is None else str(value)


def _event(name: str, payload: dict[str, Any]) -> IntegrationMessage:
    return IntegrationMessage(type=MOTORCYCLES + name, kind="event", payload=payload)


def motorcycle_reserved(unit_id: uuid.UUID, reservation_id: uuid.UUID, vin: str | None) -> IntegrationMessage:
    return _event("MotorcycleReserved", {"unitId": _id(unit_id), "reservationId": _id(reservation_id), "vin": vin})


def motorcycle_reservation_rejected(unit_id: uuid.UUID, reservation_id: uuid.UUID, reason: str) -> IntegrationMessage:
    return _event(
        "MotorcycleReservationRejected", {"unitId": _id(unit_id), "reservationId": _id(reservation_id), "reason": reason}
    )


def motorcycle_released(unit_id: uuid.UUID, reservation_id: uuid.UUID | None, sale_id: uuid.UUID | None) -> IntegrationMessage:
    return _event("MotorcycleReleased", {"unitId": _id(unit_id), "reservationId": _id(reservation_id), "saleId": _id(sale_id)})


def motorcycle_sold(unit_id: uuid.UUID, sale_id: uuid.UUID, vin: str | None) -> IntegrationMessage:
    return _event("MotorcycleSold", {"unitId": _id(unit_id), "saleId": _id(sale_id), "vin": vin})


def owner_assigned(
    unit_id: uuid.UUID,
    vin: str | None,
    serial_number: str | None,
    origin: str,
    brand: str,
    model: str,
    year: int,
    color: str,
    owner_id: uuid.UUID,
    owner_name: str,
    sale_id: uuid.UUID | None,
) -> IntegrationMessage:
    return _event(
        "OwnerAssigned",
        {
            "unitId": _id(unit_id),
            "vin": vin,
            "serialNumber": serial_number,
            "origin": origin,
            "brand": brand,
            "model": model,
            "year": year,
            "color": color,
            "ownerId": _id(owner_id),
            "ownerName": owner_name,
            "saleId": _id(sale_id),
        },
    )
