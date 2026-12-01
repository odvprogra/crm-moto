"""PostgreSQL con SQLAlchemy asíncrono: motor, migraciones con Alembic y la unidad de trabajo."""

from __future__ import annotations

import asyncio
import contextvars
import time
from collections.abc import Awaitable, Callable
from pathlib import Path
from typing import Any, TypeVar

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker, create_async_engine
from sqlalchemy.orm.exc import StaleDataError

from ..application.shared import ConflictError
from ..domain.shared import AggregateRoot, DomainEvent
from .config import Config
from .context import log

T = TypeVar("T")
DomainEventHandler = Callable[[DomainEvent], Awaitable[None]]

MAX_DISPATCH_ROUNDS = 10
SERVICE_ROOT = Path(__file__).resolve().parents[2]


def create_engine(config: Config) -> AsyncEngine:
    return create_async_engine(config.database_url, pool_size=10, max_overflow=10, pool_pre_ping=True)


def run_migrations(config: Config) -> None:
    """Aplica las migraciones de Alembic (carpeta migrations/). Espera a que la base esté lista."""
    from alembic import command
    from alembic.config import Config as AlembicConfig

    alembic_config = AlembicConfig(str(SERVICE_ROOT / "alembic.ini"))
    alembic_config.set_main_option("script_location", str(SERVICE_ROOT / "migrations"))
    alembic_config.set_main_option("sqlalchemy.url", config.database_url.replace("%", "%%"))
    max_attempts = 10
    for attempt in range(1, max_attempts + 1):
        try:
            command.upgrade(alembic_config, "head")
            return
        except (OSError, ConnectionError) as error:
            if attempt == max_attempts:
                raise
            log.warning("Database not ready (attempt %s/%s): %s. Retrying in 3 seconds.", attempt, max_attempts, error)
            time.sleep(3)


class _Transaction:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.aggregates: list[AggregateRoot] = []


class SqlAlchemyUnitOfWork:
    """
    Unidad de trabajo: mientras dura `run`, los repositorios comparten la misma sesión. Al terminar se
    despachan los eventos de dominio (los de integración van al outbox) y se confirma todo junto.
    """

    def __init__(self, sessions: async_sessionmaker[AsyncSession]) -> None:
        self._sessions = sessions
        self._current: contextvars.ContextVar[_Transaction | None] = contextvars.ContextVar("transaction", default=None)
        self._handlers: list[DomainEventHandler] = []

    def on_domain_event(self, handler: DomainEventHandler) -> None:
        self._handlers.append(handler)

    @property
    def session(self) -> AsyncSession:
        transaction = self._current.get()
        if transaction is None:
            raise RuntimeError("There is no unit of work in progress.")
        return transaction.session

    @property
    def in_transaction(self) -> bool:
        return self._current.get() is not None

    async def run(self, work: Callable[[], Awaitable[T]]) -> T:
        if self._current.get() is not None:
            return await work()
        async with self._sessions() as session:
            transaction = _Transaction(session)
            token = self._current.set(transaction)
            try:
                async with session.begin():
                    result = await work()
                    await self._dispatch(transaction)
                    await session.flush()
                return result
            except StaleDataError as error:
                raise ConflictError(
                    "concurrency_conflict", "El registro cambió mientras lo editabas. Vuelve a cargarlo e inténtalo de nuevo."
                ) from error
            finally:
                self._current.reset(token)

    def track(self, aggregate: AggregateRoot) -> None:
        transaction = self._current.get()
        if transaction is None:
            raise RuntimeError("Aggregates can only be tracked inside a unit of work.")
        if not any(a is aggregate for a in transaction.aggregates):
            transaction.aggregates.append(aggregate)

    async def _dispatch(self, transaction: _Transaction) -> None:
        for _ in range(MAX_DISPATCH_ROUNDS):
            events = [event for aggregate in transaction.aggregates for event in aggregate.pull_domain_events()]
            if not events:
                return
            for event in events:
                for handler in self._handlers:
                    await handler(event)
        raise RuntimeError("Domain events kept producing new events after several rounds.")


class Reader:
    """Lecturas con SQL directo (el equivalente a Dapper): devuelven filas, no agregados."""

    def __init__(self, engine: AsyncEngine) -> None:
        self._engine = engine

    async def all(self, sql: str, **params: Any) -> list[dict[str, Any]]:
        async with self._engine.connect() as connection:
            result = await connection.execute(text(sql), params)
            return [dict(row) for row in result.mappings()]

    async def one(self, sql: str, **params: Any) -> dict[str, Any] | None:
        rows = await self.all(sql, **params)
        return rows[0] if rows else None

    async def scalar(self, sql: str, **params: Any) -> Any:
        async with self._engine.connect() as connection:
            return (await connection.execute(text(sql), params)).scalar()


async def wait_for(engine: AsyncEngine) -> None:
    for attempt in range(1, 11):
        try:
            async with engine.connect() as connection:
                await connection.execute(text("SELECT 1"))
            return
        except (OSError, ConnectionError):
            if attempt == 10:
                raise
            await asyncio.sleep(3)
