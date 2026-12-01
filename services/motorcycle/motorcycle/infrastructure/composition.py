"""Raíz de composición: arma los casos de uso con sus puertos y registra las colas del servicio."""

from __future__ import annotations

import asyncio
import uuid
from dataclasses import dataclass
from typing import Any

import aio_pika
from aio_pika.abc import AbstractRobustConnection
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from ..application.contracts import MotorcycleQueues
from ..application.queries import CatalogQueries, DatasheetQueries, DatasheetRenderer, UnitQueries
from ..application.services import MotorcycleService, to_integration_message
from ..application.shared import SystemClock
from ..domain.shared import DomainEvent
from .config import Config
from .context import log
from .database import Reader, SqlAlchemyUnitOfWork, create_engine
from .datasheet_pdf import ReportLabDatasheetRenderer
from .mapping import map_domain
from .messaging import IncomingEnvelope, OutboxMessageBus, OutboxPublisher, RabbitConsumers, Subscription
from .queries import SqlCatalogQueries, SqlDatasheetQueries, SqlUnitQueries
from .repositories import SqlBrandRepository, SqlModelRepository, SqlUnitRepository
from .seed import seed_demo_catalog


def _uuid(value: Any) -> uuid.UUID | None:
    return None if value in (None, "") else uuid.UUID(str(value))


@dataclass
class Container:
    config: Config
    engine: AsyncEngine
    reader: Reader
    service: MotorcycleService
    catalog_queries: CatalogQueries
    unit_queries: UnitQueries
    datasheet_queries: DatasheetQueries
    renderer: DatasheetRenderer
    consumers: RabbitConsumers
    connection: AbstractRobustConnection | None = None
    publisher: OutboxPublisher | None = None

    async def start(self) -> None:
        if self.config.seed_demo_data:
            await seed_demo_catalog(self.reader, self.service)
        # connect_robust reconecta solo una vez conectado; la primera conexión se reintenta aquí.
        while True:
            try:
                self.connection = await aio_pika.connect_robust(self.config.rabbit_url, reconnect_interval=3)
                break
            except (OSError, aio_pika.exceptions.AMQPConnectionError) as error:
                log.warning("RabbitMQ not ready: %s. Retrying in 3 seconds.", error)
                await asyncio.sleep(3)
        await self.consumers.start(self.connection)
        log.info("Connected to RabbitMQ at %s", self.config.rabbit_host)
        self.publisher = OutboxPublisher(self.engine, lambda: self.connection, self.config.service_name, self.config.rabbit_host)
        self.publisher.start()

    async def stop(self) -> None:
        if self.publisher:
            await self.publisher.stop()
        if self.connection:
            await self.connection.close()
        await self.engine.dispose()


def build_container(config: Config) -> Container:
    map_domain()
    engine = create_engine(config)
    sessions = async_sessionmaker(engine, class_=AsyncSession, expire_on_commit=False)
    uow = SqlAlchemyUnitOfWork(sessions)
    bus = OutboxMessageBus(uow, config.service_name)

    async def publish_integration_event(event: DomainEvent) -> None:
        message = to_integration_message(event)
        if message is not None:
            await bus.publish(message)

    uow.on_domain_event(publish_integration_event)

    service = MotorcycleService(
        SqlBrandRepository(uow), SqlModelRepository(uow), SqlUnitRepository(uow), bus, uow, SystemClock()
    )
    reader = Reader(engine)

    async def reserve(m: dict[str, Any], _: IncomingEnvelope) -> None:
        await service.request_reservation(_uuid(m["unitId"]), _uuid(m["reservationId"]), _uuid(m["customerId"]))  # type: ignore[arg-type]

    async def release(m: dict[str, Any], _: IncomingEnvelope) -> None:
        await service.release(_uuid(m["unitId"]), _uuid(m.get("reservationId")), _uuid(m.get("saleId")))  # type: ignore[arg-type]

    async def mark_as_sold(m: dict[str, Any], _: IncomingEnvelope) -> None:
        await service.mark_as_sold(_uuid(m["unitId"]), _uuid(m["reservationId"]), _uuid(m["saleId"]))  # type: ignore[arg-type]

    async def deliver(m: dict[str, Any], _: IncomingEnvelope) -> None:
        await service.deliver(_uuid(m["unitId"]), _uuid(m["saleId"]), _uuid(m["customerId"]), m.get("customerName") or "")  # type: ignore[arg-type]

    # Los comandos de Sales llegan directo a estas colas (mismos nombres que en la versión .NET).
    consumers = RabbitConsumers(
        uow,
        [
            Subscription(MotorcycleQueues.RESERVE_UNIT, reserve),
            Subscription(MotorcycleQueues.RELEASE_UNIT, release),
            Subscription(MotorcycleQueues.MARK_UNIT_AS_SOLD, mark_as_sold),
            Subscription(MotorcycleQueues.DELIVER_UNIT, deliver),
        ],
    )

    return Container(
        config=config,
        engine=engine,
        reader=reader,
        service=service,
        catalog_queries=SqlCatalogQueries(reader),
        unit_queries=SqlUnitQueries(reader),
        datasheet_queries=SqlDatasheetQueries(reader),
        renderer=ReportLabDatasheetRenderer(),
        consumers=consumers,
    )
