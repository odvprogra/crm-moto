"""
Configuración desde variables de entorno con los mismos nombres que los servicios .NET
(Seccion__Clave). Los valores por defecto son para correr el servicio fuera de Docker.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from urllib.parse import quote


def _env(name: str, default: str) -> str:
    value = os.environ.get(name)
    return default if value is None or value == "" else value


def _flag(name: str, default: bool) -> bool:
    value = os.environ.get(name)
    return default if value is None or value == "" else value.lower() == "true"


@dataclass(frozen=True)
class Config:
    service_name: str
    port: int
    db_host: str
    db_port: int
    db_name: str
    db_user: str
    db_password: str
    rabbit_host: str
    rabbit_port: int
    rabbit_vhost: str
    rabbit_user: str
    rabbit_password: str
    jwt_authority: str
    jwt_issuer: str
    jwt_audience: str
    seed_demo_data: bool
    openapi_enabled: bool

    @property
    def database_url(self) -> str:
        return (
            f"postgresql+asyncpg://{quote(self.db_user, safe='')}:{quote(self.db_password, safe='')}"
            f"@{self.db_host}:{self.db_port}/{self.db_name}"
        )

    @property
    def rabbit_url(self) -> str:
        return (
            f"amqp://{quote(self.rabbit_user, safe='')}:{quote(self.rabbit_password, safe='')}"
            f"@{self.rabbit_host}:{self.rabbit_port}/{quote(self.rabbit_vhost, safe='')}"
        )


def load_config() -> Config:
    return Config(
        service_name="motorcycle",
        port=int(_env("PORT", "8080")),
        db_host=_env("Database__Host", "localhost"),
        db_port=int(_env("Database__Port", "5432")),
        db_name=_env("Database__Name", "motorcycle_db"),
        db_user=_env("Database__Username", "motorcycle_user"),
        db_password=_env("Database__Password", ""),
        rabbit_host=_env("RabbitMq__Host", "localhost"),
        rabbit_port=int(_env("RabbitMq__Port", "5672")),
        rabbit_vhost=_env("RabbitMq__VirtualHost", "/"),
        rabbit_user=_env("RabbitMq__Username", "guest"),
        rabbit_password=_env("RabbitMq__Password", "guest"),
        jwt_authority=_env("Jwt__Authority", "http://localhost:5101"),
        jwt_issuer=_env("Jwt__Issuer", "motoflow-identity"),
        jwt_audience=_env("Jwt__Audience", "motoflow-api"),
        seed_demo_data=_flag("Seed__DemoData", False),
        openapi_enabled=_flag("OpenApi__Enabled", False),
    )
