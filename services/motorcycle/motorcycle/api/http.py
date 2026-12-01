"""Ayudas HTTP: ProblemDetails, respuesta JSON, lectura estricta del cuerpo y de los parámetros."""

from __future__ import annotations

import re
import uuid
from datetime import UTC, datetime
from decimal import Decimal
from typing import Any

from starlette.responses import Response

from ..application.shared import NotFoundError, ValidationError
from ..infrastructure.messaging import to_json

UUID_PATTERN = re.compile(r"^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$")

TITLES = {400: "Bad Request", 401: "Unauthorized", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed",
          409: "Conflict", 422: "Unprocessable Entity", 500: "An error occurred while processing your request."}
SECTIONS = {400: "5.1", 401: "5.2", 403: "5.4", 404: "5.5", 405: "5.6", 409: "5.10", 422: "5.21"}

UNAUTHORIZED_DETAIL = "Tu sesión no es válida o ya expiró. Vuelve a iniciar sesión."
FORBIDDEN_DETAIL = "No tienes permiso para realizar esta acción."


class MalformedRequest(Exception):
    """El cuerpo no se pudo leer (JSON roto o un tipo equivocado)."""


class JsonResponse(Response):
    media_type = "application/json"

    def render(self, content: Any) -> bytes:
        return to_json(content).encode("utf-8")


def problem(status: int, code: str, detail: str, instance: str, **extra: Any) -> Response:
    body = {
        "type": f"https://tools.ietf.org/html/rfc9110#section-15.{SECTIONS.get(status, '6.1')}",
        "title": TITLES.get(status, "Error"),
        "status": status,
        "detail": detail,
        "instance": instance,
        "code": code,
        **extra,
    }
    return Response(to_json(body), status_code=status, media_type="application/problem+json")


def route_id(value: str) -> uuid.UUID:
    """Un id que no es UUID se trata como recurso inexistente, como {id:guid} en .NET."""
    if not UUID_PATTERN.match(value):
        raise NotFoundError("not_found", "El recurso no existe.")
    return uuid.UUID(value)


def _invalid(name: str) -> ValidationError:
    return ValidationError([{"field": name, "message": "El valor no es válido."}])


def query_int(params: Any, name: str) -> int | None:
    value = params.get(name)
    if value is None or value == "":
        return None
    if not re.fullmatch(r"-?\d+", value):
        raise _invalid(name)
    return int(value)


def query_text(params: Any, name: str) -> str | None:
    value = params.get(name)
    return value if value else None


def query_uuid(params: Any, name: str) -> uuid.UUID | None:
    value = params.get(name)
    if value is None or value == "":
        return None
    if not UUID_PATTERN.match(value):
        raise _invalid(name)
    return uuid.UUID(value)


class JsonBody:
    """Lectura estricta, como System.Text.Json: un campo que falta toma su valor por defecto."""

    def __init__(self, data: Any) -> None:
        if not isinstance(data, dict):
            raise MalformedRequest()
        self._data = data

    def text(self, name: str) -> str | None:
        value = self._data.get(name)
        if value is None:
            return None
        if not isinstance(value, str):
            raise MalformedRequest()
        return value

    def optional_decimal(self, name: str) -> Decimal | None:
        value = self._data.get(name)
        if value is None:
            return None
        if isinstance(value, bool) or not isinstance(value, (int, float)):
            raise MalformedRequest()
        return Decimal(str(value))

    def decimal(self, name: str) -> Decimal:
        return self.optional_decimal(name) or Decimal("0")

    def optional_int(self, name: str) -> int | None:
        value = self._data.get(name)
        if value is None:
            return None
        if isinstance(value, bool) or not isinstance(value, (int, float)) or int(value) != value:
            raise MalformedRequest()
        return int(value)

    def int(self, name: str) -> int:
        result = self.optional_int(name)
        return 0 if result is None else result

    def optional_uuid(self, name: str) -> uuid.UUID | None:
        value = self.text(name)
        if value is None:
            return None
        if not UUID_PATTERN.match(value):
            raise MalformedRequest()
        parsed = uuid.UUID(value)
        return None if parsed.int == 0 else parsed


def utc_now() -> datetime:
    return datetime.now(UTC)
