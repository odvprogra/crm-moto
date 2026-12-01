"""Aplicación FastAPI: correlación, autenticación, ProblemDetails, salud y rutas."""

from __future__ import annotations

import re
import uuid
from contextlib import asynccontextmanager
from collections.abc import AsyncIterator

from fastapi import FastAPI, Request
from sqlalchemy import text
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.responses import PlainTextResponse, Response

from ..application.shared import AppError, ValidationError
from ..domain.shared import DomainException
from ..infrastructure.composition import Container
from ..infrastructure.context import current_correlation_id, log, reset_correlation, use_correlation
from .auth import JwtValidator
from .http import MalformedRequest, problem
from .routes import router

CORRELATION_HEADER = "X-Correlation-Id"
UUID_PATTERN = re.compile(r"^[0-9a-fA-F-]{36}$")
PUBLIC_PATHS = ("/health", "/openapi/", "/docs")


def create_app(container: Container) -> FastAPI:
    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        await container.start()
        yield
        await container.stop()

    openapi = container.config.openapi_enabled
    app = FastAPI(
        title="Motorcycle Service",
        version="v1",
        lifespan=lifespan,
        openapi_url="/openapi/v1.json" if openapi else None,
        docs_url="/docs" if openapi else None,
        redoc_url=None,
    )
    app.state.container = container
    validator = JwtValidator(container.config)

    @app.middleware("http")
    async def correlation_and_auth(request: Request, call_next):  # type: ignore[no-untyped-def]
        incoming = request.headers.get(CORRELATION_HEADER)
        token = use_correlation(uuid.UUID(incoming) if incoming and UUID_PATTERN.match(incoming) else None)
        try:
            path = request.url.path
            if not any(path == p or path.startswith(p) for p in PUBLIC_PATHS):
                try:
                    request.state.user = await validator.authenticate(request)
                except AppError as error:
                    response = _to_problem(error, path)
                    response.headers[CORRELATION_HEADER] = str(current_correlation_id())
                    return response
            response = await call_next(request)
            response.headers[CORRELATION_HEADER] = str(current_correlation_id())
            return response
        finally:
            reset_correlation(token)

    async def on_error(request: Request, error: Exception) -> Response:
        return _to_problem(error, request.url.path)

    # Un manejador por tipo: los conocidos no pasan por el middleware de errores del servidor.
    for known in (AppError, DomainException, MalformedRequest, Exception):
        app.add_exception_handler(known, on_error)

    @app.exception_handler(StarletteHTTPException)
    async def on_http_error(request: Request, error: StarletteHTTPException) -> Response:
        return _to_problem(error, request.url.path)

    @app.get("/health", include_in_schema=False)
    async def health() -> Response:
        try:
            async with container.engine.connect() as connection:
                await connection.execute(text("SELECT 1"))
            return PlainTextResponse("Healthy")
        except Exception:  # noqa: BLE001
            return PlainTextResponse("Unhealthy", status_code=503)

    app.include_router(router)
    return app


def _to_problem(error: Exception, instance: str) -> Response:
    if isinstance(error, ValidationError):
        return problem(400, error.code, error.message, instance, errors=error.errors)
    if isinstance(error, AppError):
        return problem(error.status, error.code, error.message, instance)
    if isinstance(error, DomainException):
        return problem(422, error.code, error.message, instance)
    if isinstance(error, MalformedRequest):
        return problem(400, "malformed_json", "El cuerpo de la petición no es válido.", instance)
    if isinstance(error, StarletteHTTPException):
        if error.status_code == 404:
            return problem(404, "not_found", "El recurso no existe.", instance)
        return problem(error.status_code, "error", str(error.detail), instance)
    log.exception("Unhandled exception", exc_info=error)
    return problem(500, "unexpected_error", "Ocurrió un error inesperado. Inténtalo de nuevo.", instance)
