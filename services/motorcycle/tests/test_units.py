import uuid
from datetime import UTC, datetime
from decimal import Decimal

import pytest

from motorcycle.domain.shared import DomainException, new_id
from motorcycle.domain.units import (
    MotorcycleReservationRejected,
    MotorcycleReserved,
    MotorcycleUnit,
    OwnerAssigned,
    SerialNumber,
    UnitStatus,
    Vin,
    VersionSnapshot,
)

NOW = datetime(2026, 11, 7, 12, 0, tzinfo=UTC)
RESERVATION = uuid.uuid4()
SALE = uuid.uuid4()
CUSTOMER = uuid.uuid4()
SNAPSHOT = VersionSnapshot(uuid.uuid4(), "Kawasaki", "Ninja 400", "ABS", Decimal("52900"))


def new_unit() -> MotorcycleUnit:
    unit = MotorcycleUnit.register_dealer_unit(SNAPSHOT, Vin.create("JKAEXK40ABN000101"), "Verde", 2026, None, NOW)
    unit.clear_domain_events()
    return unit


@pytest.mark.parametrize("value", ["", "SHORT", "JKAEXK40ABN00010I"])
def test_a_vin_must_have_17_valid_characters(value: str) -> None:
    with pytest.raises(DomainException) as error:
        Vin.create(value)
    assert error.value.code == "motorcycle.invalid_vin"


def test_a_new_dealer_unit_is_available_and_uses_the_version_price() -> None:
    unit = new_unit()
    assert unit.status == UnitStatus.AVAILABLE
    assert unit.price == Decimal("52900")


def test_reserving_an_available_unit_blocks_it_for_that_reservation() -> None:
    unit = new_unit()
    unit.request_reservation(RESERVATION, CUSTOMER, NOW)
    assert unit.status == UnitStatus.RESERVED
    assert [type(e) for e in unit.domain_events] == [MotorcycleReserved]


def test_a_reserved_unit_rejects_a_second_reservation() -> None:
    unit = new_unit()
    unit.request_reservation(RESERVATION, CUSTOMER, NOW)
    unit.clear_domain_events()

    unit.request_reservation(uuid.uuid4(), uuid.uuid4(), NOW)

    assert unit.reservation_id == RESERVATION
    assert [type(e) for e in unit.domain_events] == [MotorcycleReservationRejected]


def test_releasing_the_reservation_makes_the_unit_available_again() -> None:
    unit = new_unit()
    unit.request_reservation(RESERVATION, CUSTOMER, NOW)
    unit.release(RESERVATION, None, NOW)
    assert unit.status == UnitStatus.AVAILABLE
    assert unit.reservation_id is None


def test_a_unit_follows_reserved_sold_delivered_and_gets_its_owner_on_delivery() -> None:
    unit = new_unit()
    unit.request_reservation(RESERVATION, CUSTOMER, NOW)
    unit.mark_as_sold(RESERVATION, SALE, NOW)
    assert unit.owner_id is None

    unit.deliver(SALE, CUSTOMER, "Carlos Méndez", NOW)

    assert unit.status == UnitStatus.DELIVERED
    assert unit.owner_id == CUSTOMER
    assert any(isinstance(e, OwnerAssigned) and e.owner_name == "Carlos Méndez" for e in unit.domain_events)
    assert unit.row_version == 3


def test_an_available_unit_cannot_be_sold_without_a_reservation() -> None:
    unit = new_unit()
    with pytest.raises(DomainException) as error:
        unit.mark_as_sold(RESERVATION, SALE, NOW)
    assert error.value.code == "motorcycle.invalid_transition"


def test_an_external_motorcycle_has_an_owner_and_cannot_be_reserved() -> None:
    unit = MotorcycleUnit.register_external(
        None, SerialNumber.create("ser-12345"), "Honda", "Wave", 2018, "Rojo", CUSTOMER, "Carlos Méndez", NOW
    )
    unit.clear_domain_events()

    unit.request_reservation(RESERVATION, CUSTOMER, NOW)

    assert unit.status == UnitStatus.EXTERNAL
    assert unit.identifier == "SER-12345"
    assert [type(e) for e in unit.domain_events] == [MotorcycleReservationRejected]


def test_an_external_motorcycle_needs_a_vin_or_serial_number() -> None:
    with pytest.raises(DomainException) as error:
        MotorcycleUnit.register_external(None, None, "Honda", "Wave", 2018, "Rojo", CUSTOMER, "Carlos", NOW)
    assert error.value.code == "motorcycle.identifier_required"


def test_the_year_must_be_realistic() -> None:
    with pytest.raises(DomainException) as error:
        MotorcycleUnit.register_dealer_unit(SNAPSHOT, Vin.create("JKAEXK40ABN000102"), "Verde", 2040, None, NOW)
    assert error.value.code == "motorcycle.invalid_year"


def test_ids_are_version_7() -> None:
    assert new_id().version == 7
