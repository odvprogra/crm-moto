import uuid
from dataclasses import replace
from datetime import UTC, datetime
from decimal import Decimal

import pytest

from motorcycle.application.queries import Datasheet, SpecsView
from motorcycle.application.services import SpecsInput
from motorcycle.domain.catalog import MotorcycleModel, VersionSpecsUpdated
from motorcycle.domain.shared import DomainException
from motorcycle.infrastructure.datasheet_pdf import ReportLabDatasheetRenderer, measure, money

NOW = datetime(2026, 11, 23, 12, 0, tzinfo=UTC)
SPECS = SpecsInput(
    "Bicilíndrico en paralelo", Decimal("45"), Decimal("37"), "6 velocidades", "Inyección", "Líquida", "Eléctrico",
    "Disco de 310 mm", "Disco de 220 mm", "110/70-17 · 150/60-17", Decimal("14"), Decimal("168"), 785, 190,
    "Frenos ABS\nEmbrague asistido",
)


def new_model() -> MotorcycleModel:
    return MotorcycleModel.create(uuid.uuid4(), "Ninja 400", "Deportiva", NOW)


def test_a_new_version_starts_without_a_datasheet_and_can_receive_one() -> None:
    model = new_model()
    version = model.add_version("ABS", 399, Decimal("52900"))
    assert version.specs.is_empty

    model.update_version_specs(version.id, SPECS.to_domain())

    assert version.specs.power_hp == Decimal("45")
    assert version.specs.transmission == "6 velocidades"
    assert any(isinstance(e, VersionSpecsUpdated) for e in model.domain_events)


def test_saving_the_same_datasheet_twice_does_not_raise_a_new_event() -> None:
    model = new_model()
    version = model.add_version("ABS", 399, Decimal("52900"))
    model.update_version_specs(version.id, SPECS.to_domain())
    model.clear_domain_events()

    model.update_version_specs(version.id, SPECS.to_domain())

    assert model.domain_events == []


def test_datasheet_measures_must_be_positive() -> None:
    with pytest.raises(DomainException) as error:
        replace(SPECS, weight_kg=Decimal("0")).to_domain()
    assert error.value.code == "version.invalid_specs"


def test_the_datasheet_belongs_to_a_version_of_the_same_model() -> None:
    model = new_model()
    model.add_version("ABS", 399, Decimal("52900"))
    with pytest.raises(DomainException) as error:
        model.update_version_specs(uuid.uuid4(), SPECS.to_domain())
    assert error.value.code == "version.not_found"


def test_a_model_cannot_repeat_a_version_name() -> None:
    model = new_model()
    model.add_version("ABS", 399, Decimal("52900"))
    with pytest.raises(DomainException) as error:
        model.add_version("abs", 399, Decimal("52900"))
    assert error.value.code == "version.name_taken"


def _datasheet(unit: bool, specs: SpecsView) -> Datasheet:
    return Datasheet(
        uuid.uuid4(), "Kawasaki", "Ninja 400", "Deportiva", "ABS", 399, Decimal("52900"),
        uuid.uuid4() if unit else None, "JKAEXK40ABN000101" if unit else None, "Verde" if unit else None,
        2026 if unit else None, "available" if unit else None, specs, NOW,
    )


def test_the_renderer_produces_a_pdf_for_a_unit_and_for_a_version_without_specs() -> None:
    full = SpecsView(**{k: v for k, v in SPECS.__dict__.items()})
    empty = SpecsView(*([None] * 15))
    renderer = ReportLabDatasheetRenderer()
    for datasheet in (_datasheet(True, full), _datasheet(False, empty)):
        pdf = renderer.render(datasheet)
        assert len(pdf) > 1000
        assert pdf[:4] == b"%PDF"


def test_money_and_measures_use_the_bolivian_format() -> None:
    assert money(Decimal("52900")) == "Bs 52.900,00"
    assert measure(Decimal("17.7"), "L") == "17,7 L"
    assert measure(Decimal("45.0"), "HP") == "45 HP"
    assert measure(1000, "mm") == "1.000 mm"
    assert measure(None, "kg") == "—"


def test_the_file_name_is_readable() -> None:
    datasheet = _datasheet(True, SpecsView(*([None] * 15)))
    assert datasheet.file_name() == "ficha-kawasaki-ninja-400-abs-jkaexk40abn000101.pdf"
