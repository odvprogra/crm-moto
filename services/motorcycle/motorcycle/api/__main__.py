"""Arranque: espera la base, aplica las migraciones de Alembic y levanta la API en el puerto 8080."""

from __future__ import annotations

import uvicorn

from ..infrastructure.composition import build_container
from ..infrastructure.config import load_config
from ..infrastructure.context import configure_logging, log
from ..infrastructure.database import run_migrations
from .app import create_app


def main() -> None:
    configure_logging()
    config = load_config()
    run_migrations(config)
    log.info("Migrations applied")
    app = create_app(build_container(config))
    log.info("Motorcycle Service listening on port %s", config.port)
    uvicorn.run(app, host="0.0.0.0", port=config.port, log_config=None, access_log=False)


if __name__ == "__main__":
    main()
