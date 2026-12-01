"""
Valida el JWT que firma Identity (RS256) contra su JWKS, igual que los servicios .NET: emisor
"motoflow-identity", audiencia "motoflow-api" y un minuto de tolerancia.
"""

from __future__ import annotations

import asyncio
import uuid
from dataclasses import dataclass

import jwt
from starlette.requests import Request

from ..application.shared import ForbiddenError, UnauthorizedError
from ..domain.shared import EMPTY_ID
from ..infrastructure.config import Config
from .http import FORBIDDEN_DETAIL, UNAUTHORIZED_DETAIL


@dataclass(frozen=True)
class CurrentUser:
    user_id: uuid.UUID
    name: str
    roles: list[str]


class JwtValidator:
    def __init__(self, config: Config) -> None:
        self._config = config
        self._jwks = jwt.PyJWKClient(f"{config.jwt_authority.rstrip('/')}/.well-known/jwks.json", cache_keys=True)

    async def authenticate(self, request: Request) -> CurrentUser:
        header = request.headers.get("authorization", "")
        token = header[len("Bearer ") :].strip() if header.startswith("Bearer ") else ""
        if not token:
            raise UnauthorizedError("unauthorized", UNAUTHORIZED_DETAIL)
        try:
            key = await asyncio.to_thread(self._jwks.get_signing_key_from_jwt, token)
            claims = jwt.decode(
                token,
                key.key,
                algorithms=["RS256"],
                audience=self._config.jwt_audience,
                issuer=self._config.jwt_issuer,
                leeway=60,
            )
        except Exception as error:  # noqa: BLE001 - cualquier fallo del token es 401
            raise UnauthorizedError("unauthorized", UNAUTHORIZED_DETAIL) from error

        claim = claims.get("role")
        roles = [str(r) for r in claim] if isinstance(claim, list) else [claim] if isinstance(claim, str) else []
        try:
            user_id = uuid.UUID(str(claims.get("sub")))
        except ValueError:
            user_id = EMPTY_ID
        return CurrentUser(user_id, str(claims.get("name") or "Sistema"), roles)


def require_roles(user: CurrentUser, *roles: str) -> None:
    if not any(role in user.roles for role in roles):
        raise ForbiddenError("forbidden", FORBIDDEN_DETAIL)
