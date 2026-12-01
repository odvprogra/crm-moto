"""Endpoints de catálogo y motos. Mismas rutas, roles y respuestas que la versión .NET."""

from __future__ import annotations

import unicodedata
from urllib.parse import quote

from fastapi import APIRouter, Request
from starlette.responses import Response

from ..application.queries import UnitFilter
from ..application.services import CatalogErrors, DatasheetErrors, SpecsInput, UnitErrors
from ..application.shared import PageRequest, Roles
from ..infrastructure.composition import Container
from .auth import CurrentUser, require_roles
from .http import JsonBody, JsonResponse, MalformedRequest, query_int, query_text, query_uuid, route_id

router = APIRouter()


def _container(request: Request) -> Container:
    return request.app.state.container


def _user(request: Request) -> CurrentUser:
    return request.state.user


async def _body(request: Request) -> JsonBody:
    try:
        data = await request.json()
    except Exception as error:  # noqa: BLE001
        raise MalformedRequest() from error
    return JsonBody(data)


def _created(location: str, content: object) -> JsonResponse:
    return JsonResponse(content, status_code=201, headers={"Location": location})


def _pdf(container: Container, datasheet) -> Response:  # type: ignore[no-untyped-def]
    name = datasheet.file_name()
    # Los encabezados HTTP van en ASCII (el gateway rechaza "á"): filename lleva la versión sin
    # acentos y filename* el nombre real codificado (RFC 6266), como hace ASP.NET.
    ascii_name = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode("ascii")
    return Response(
        container.renderer.render(datasheet),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename=\"{ascii_name}\"; filename*=UTF-8''{quote(name)}"},
    )


# Catálogo


@router.get("/api/v1/brands")
async def list_brands(request: Request) -> JsonResponse:
    return JsonResponse(await _container(request).catalog_queries.list_brands())


@router.post("/api/v1/brands")
async def register_brand(request: Request) -> JsonResponse:
    require_roles(_user(request), Roles.ADMIN)
    container = _container(request)
    body = await _body(request)
    brand_id = await container.service.register_brand(body.text("name"))
    brand = next(b for b in await container.catalog_queries.list_brands() if b["id"] == brand_id)
    return _created(f"/api/v1/brands/{brand_id}", brand)


@router.get("/api/v1/models")
async def list_models(request: Request) -> JsonResponse:
    brand_id = query_uuid(request.query_params, "brandId")
    return JsonResponse(await _container(request).catalog_queries.list_models(brand_id))


@router.get("/api/v1/models/{model_id}")
async def get_model(request: Request, model_id: str) -> JsonResponse:
    model = await _container(request).catalog_queries.get_model(route_id(model_id))
    if model is None:
        raise CatalogErrors.model_not_found()
    return JsonResponse(model)


@router.post("/api/v1/models")
async def register_model(request: Request) -> JsonResponse:
    require_roles(_user(request), Roles.ADMIN)
    container = _container(request)
    body = await _body(request)
    model_id = await container.service.register_model(body.optional_uuid("brandId"), body.text("name"), body.text("category"))
    return _created(f"/api/v1/models/{model_id}", await container.catalog_queries.get_model(model_id))


@router.post("/api/v1/models/{model_id}/versions")
async def add_version(request: Request, model_id: str) -> JsonResponse:
    require_roles(_user(request), Roles.ADMIN)
    container = _container(request)
    model = route_id(model_id)
    body = await _body(request)
    await container.service.add_version(model, body.text("name"), body.int("engineCc"), body.decimal("basePrice"))
    return _created(f"/api/v1/models/{model}", await container.catalog_queries.get_model(model))


@router.put("/api/v1/models/{model_id}/versions/{version_id}/specs")
async def update_specs(request: Request, model_id: str, version_id: str) -> JsonResponse:
    require_roles(_user(request), Roles.ADMIN)
    container = _container(request)
    model = route_id(model_id)
    version = route_id(version_id)
    body = await _body(request)
    specs = SpecsInput(
        body.text("engineType"),
        body.optional_decimal("powerHp"),
        body.optional_decimal("torqueNm"),
        body.text("transmission"),
        body.text("fuelSystem"),
        body.text("cooling"),
        body.text("startSystem"),
        body.text("frontBrake"),
        body.text("rearBrake"),
        body.text("tires"),
        body.optional_decimal("fuelCapacityLiters"),
        body.optional_decimal("weightKg"),
        body.optional_int("seatHeightMm"),
        body.optional_int("topSpeedKmh"),
        body.text("highlights"),
    )
    await container.service.update_version_specs(model, version, specs)
    return JsonResponse(await container.catalog_queries.get_model(model))


@router.get("/api/v1/models/{model_id}/versions/{version_id}/datasheet")
async def version_datasheet(request: Request, model_id: str, version_id: str) -> JsonResponse:
    datasheet = await _container(request).datasheet_queries.for_version(route_id(model_id), route_id(version_id))
    if datasheet is None:
        raise DatasheetErrors.not_available()
    return JsonResponse(datasheet.to_dto())


@router.get("/api/v1/models/{model_id}/versions/{version_id}/datasheet.pdf")
async def version_datasheet_pdf(request: Request, model_id: str, version_id: str) -> Response:
    container = _container(request)
    datasheet = await container.datasheet_queries.for_version(route_id(model_id), route_id(version_id))
    if datasheet is None:
        raise DatasheetErrors.not_available()
    return _pdf(container, datasheet)


# Motos


@router.get("/api/v1/motorcycles")
async def list_units(request: Request) -> JsonResponse:
    params = request.query_params
    page = PageRequest.of(query_int(params, "page"), query_int(params, "size"))
    unit_filter = UnitFilter(
        query_text(params, "status"),
        query_text(params, "origin"),
        query_uuid(params, "versionId"),
        query_uuid(params, "ownerId"),
        query_text(params, "search"),
    )
    return JsonResponse(await _container(request).unit_queries.list(page, unit_filter))


@router.get("/api/v1/motorcycles/availability")
async def availability(request: Request) -> JsonResponse:
    return JsonResponse(await _container(request).catalog_queries.availability())


@router.get("/api/v1/motorcycles/by-identifier/{identifier}")
async def by_identifier(request: Request, identifier: str) -> JsonResponse:
    unit = await _container(request).unit_queries.by_identifier(identifier)
    if unit is None:
        raise UnitErrors.not_found()
    return JsonResponse(unit)


@router.get("/api/v1/motorcycles/{unit_id}")
async def get_unit(request: Request, unit_id: str) -> JsonResponse:
    unit = await _container(request).unit_queries.get(route_id(unit_id))
    if unit is None:
        raise UnitErrors.not_found()
    return JsonResponse(unit)


@router.get("/api/v1/motorcycles/{unit_id}/datasheet")
async def unit_datasheet(request: Request, unit_id: str) -> JsonResponse:
    datasheet = await _container(request).datasheet_queries.for_unit(route_id(unit_id))
    if datasheet is None:
        raise DatasheetErrors.not_available()
    return JsonResponse(datasheet.to_dto())


@router.get("/api/v1/motorcycles/{unit_id}/datasheet.pdf")
async def unit_datasheet_pdf(request: Request, unit_id: str) -> Response:
    container = _container(request)
    datasheet = await container.datasheet_queries.for_unit(route_id(unit_id))
    if datasheet is None:
        raise DatasheetErrors.not_available()
    return _pdf(container, datasheet)


@router.post("/api/v1/motorcycles")
async def register_unit(request: Request) -> JsonResponse:
    require_roles(_user(request), Roles.ADMIN)
    container = _container(request)
    body = await _body(request)
    unit_id = await container.service.register_unit(
        body.optional_uuid("versionId"), body.text("vin"), body.text("color"), body.int("year"), body.optional_decimal("price")
    )
    return _created(f"/api/v1/motorcycles/{unit_id}", await container.unit_queries.get(unit_id))


@router.post("/api/v1/motorcycles/external")
async def register_external(request: Request) -> JsonResponse:
    require_roles(_user(request), Roles.ADMIN, Roles.RECEPTIONIST)
    container = _container(request)
    body = await _body(request)
    unit_id = await container.service.register_external(
        body.text("vin"),
        body.text("serialNumber"),
        body.text("brand"),
        body.text("model"),
        body.int("year"),
        body.text("color"),
        body.optional_uuid("ownerId"),
        body.text("ownerName"),
    )
    return _created(f"/api/v1/motorcycles/{unit_id}", await container.unit_queries.get(unit_id))
