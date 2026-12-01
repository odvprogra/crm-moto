"""Correlación de la petición o del mensaje en curso y un logger de una línea que la incluye."""

from __future__ import annotations

import contextvars
import logging
import sys
import uuid

from ..domain.shared import EMPTY_ID, new_id

_correlation: contextvars.ContextVar[uuid.UUID | None] = contextvars.ContextVar("correlation_id", default=None)


def use_correlation(correlation_id: uuid.UUID | None) -> contextvars.Token:
    valid = correlation_id if correlation_id and correlation_id != EMPTY_ID else new_id()
    return _correlation.set(valid)


def reset_correlation(token: contextvars.Token) -> None:
    _correlation.reset(token)


def current_correlation_id() -> uuid.UUID:
    value = _correlation.get()
    if value is None:
        value = new_id()
        _correlation.set(value)
    return value


class _CorrelationFilter(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        record.correlation = str(_correlation.get() or "")
        return True


def configure_logging() -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.addFilter(_CorrelationFilter())
    handler.setFormatter(logging.Formatter("%(asctime)s %(levelname)-5s [%(correlation)s] %(message)s", "%Y-%m-%d %H:%M:%S"))
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(logging.INFO)
    for noisy in ("aio_pika", "aiormq", "sqlalchemy", "alembic", "uvicorn.access"):
        logging.getLogger(noisy).setLevel(logging.WARNING)


log = logging.getLogger("motorcycle")
