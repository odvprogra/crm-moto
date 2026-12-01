"""Catálogo de ejemplo para desarrollo (Seed__DemoData). Solo si no hay marcas cargadas."""

from __future__ import annotations

from decimal import Decimal as D

from ..application.services import MotorcycleService, SpecsInput
from .context import log
from .database import Reader

CATALOG = [
    ("Kawasaki", "Ninja 400", "Deportiva", "ABS", 399, D("52900"), "JKAEXK40ABN", ["Verde", "Negro", "Gris"], SpecsInput(
        "Bicilíndrico en paralelo, 4 tiempos, DOHC", D("45"), D("37"), "6 velocidades", "Inyección electrónica", "Líquida",
        "Eléctrico", "Disco de 310 mm con ABS", "Disco de 220 mm con ABS", "110/70-17 · 150/60-17", D("14"), D("168"), 785, 190,
        "Frenos ABS de doble canal\nEmbrague asistido y antirrebote\nTablero con pantalla LCD y tacómetro analógico")),
    ("Honda", "CB500X", "Adventure", "Estándar", 471, D("61500"), "MLHPC64XAEN", ["Rojo", "Negro"], SpecsInput(
        "Bicilíndrico en paralelo, 4 tiempos, DOHC", D("47"), D("43"), "6 velocidades", "Inyección PGM-FI", "Líquida", "Eléctrico",
        "Doble disco de 296 mm con ABS", "Disco de 240 mm con ABS", "110/80-19 · 160/60-17", D("17.7"), D("199"), 830, 180,
        "Parabrisas regulable\nIluminación LED\nSuspensión delantera de largo recorrido")),
    ("KTM", "390 Adventure", "Adventure", "Estándar", 373, D("58900"), "VBKJGA39ADV", ["Naranja", "Blanco"], SpecsInput(
        "Monocilíndrico, 4 tiempos, DOHC", D("43"), D("37"), "6 velocidades", "Inyección electrónica", "Líquida", "Eléctrico",
        "Disco de 320 mm con ABS", "Disco de 230 mm con ABS", "100/90-19 · 130/80-17", D("14.5"), D("172"), 855, 170,
        "ABS con modo off-road\nControl de tracción\nTablero TFT a color")),
    ("Yamaha", "MT-03", "Naked", "Estándar", 321, D("45500"), "MH3RH13MT03", ["Azul", "Negro"], SpecsInput(
        "Bicilíndrico en paralelo, 4 tiempos, DOHC", D("42"), D("29.6"), "6 velocidades", "Inyección electrónica", "Líquida",
        "Eléctrico", "Disco de 298 mm con ABS", "Disco de 220 mm con ABS", "110/70-17 · 140/70-17", D("14"), D("168"), 780, 180,
        "Horquilla invertida de 37 mm\nIluminación LED\nTablero digital")),
    ("Honda", "XR150L", "Trabajo", "Estándar", 149, D("17900"), "MLHKD15XRLB", ["Rojo", "Blanco", "Negro"], SpecsInput(
        "Monocilíndrico, 4 tiempos, OHC", D("12.5"), D("12.4"), "5 velocidades", "Carburador", "Aire", "Eléctrico y a patada",
        "Disco de 240 mm", "Tambor de 110 mm", "90/90-19 · 110/90-17", D("12"), D("129"), 825, 110,
        "Bajo consumo de combustible\nSuspensión para caminos de tierra\nParrilla trasera de carga")),
]


async def seed_demo_catalog(reader: Reader, service: MotorcycleService) -> None:
    if int(await reader.scalar("SELECT count(*) FROM brands") or 0) > 0:
        return
    brand_ids: dict[str, object] = {}
    serial = 100
    for brand, model, category, version, engine_cc, price, vin_prefix, colors, specs in CATALOG:
        if brand not in brand_ids:
            brand_ids[brand] = await service.register_brand(brand)
        model_id = await service.register_model(brand_ids[brand], model, category)  # type: ignore[arg-type]
        version_id = await service.add_version(model_id, version, engine_cc, price)
        await service.update_version_specs(model_id, version_id, specs)
        for color in colors:
            serial += 1
            await service.register_unit(version_id, f"{vin_prefix}{serial:06d}", color, 2026, None)
    log.info("Seeded demo catalog")
