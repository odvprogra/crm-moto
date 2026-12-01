"""
Mensajería con RabbitMQ en el formato de MassTransit (Diagrama_Arquitectura.md §5.1): sobre,
outbox (el mensaje se guarda en la misma transacción que el cambio), publicador en segundo plano,
y consumidores con inbox, 3 reintentos y cola "<cola>_error".
"""

from __future__ import annotations

import asyncio
import json
import socket
import uuid
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any

import aio_pika
from aio_pika.abc import AbstractChannel, AbstractIncomingMessage, AbstractRobustConnection, ExchangeType
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncEngine

from ..application.shared import IntegrationMessage
from ..domain.shared import EMPTY_ID, new_id
from .context import current_correlation_id, log, reset_correlation, use_correlation
from .database import SqlAlchemyUnitOfWork

CONTENT_TYPE = "application/vnd.masstransit+json"
CLASSIC_QUEUE = {"x-queue-type": "classic"}
RETRY_DELAYS = (0.5, 2.0, 5.0)


def to_json(value: Any) -> str:
    def default(obj: Any) -> Any:
        if isinstance(obj, uuid.UUID):
            return str(obj)
        if isinstance(obj, Decimal):
            return float(obj)
        if isinstance(obj, datetime):
            return obj.astimezone(UTC).isoformat().replace("+00:00", "Z")
        if isinstance(obj, date):
            return obj.isoformat()
        raise TypeError(f"Cannot serialize {type(obj).__name__}")

    return json.dumps(value, default=default, ensure_ascii=False)


# Sobre


@dataclass(frozen=True)
class IncomingEnvelope:
    message_id: uuid.UUID
    event_id: uuid.UUID
    correlation_id: uuid.UUID | None
    producer: str | None
    message: dict[str, Any]


def _as_id(value: Any) -> uuid.UUID | None:
    if not isinstance(value, str) or not value.strip():
        return None
    parsed = uuid.UUID(value)
    return None if parsed == EMPTY_ID else parsed


def parse_envelope(body: bytes) -> IncomingEnvelope:
    root = json.loads(body.decode("utf-8"))
    message = root["message"] if isinstance(root.get("message"), dict) else root
    message_id = _as_id(root.get("messageId")) or _as_id(message.get("eventId"))
    event_id = _as_id(message.get("eventId")) or message_id
    if event_id is None or message_id is None:
        raise ValueError("The message has neither eventId nor messageId.")
    correlation_id = _as_id(message.get("correlationId")) or _as_id(root.get("correlationId"))
    producer = message.get("producer") if isinstance(message.get("producer"), str) else None
    return IncomingEnvelope(message_id, event_id, correlation_id, producer, message)


def build_envelope(
    message_id: str, message_type: str, kind: str, destination: str, correlation_id: str | None, body: dict[str, Any],
    service_name: str, broker_host: str,
) -> bytes:
    base = "IntegrationEvent" if kind == "event" else "IntegrationCommand"
    envelope = {
        "messageId": message_id,
        "correlationId": correlation_id,
        "conversationId": correlation_id,
        "sourceAddress": f"rabbitmq://{broker_host}/{service_name}",
        "destinationAddress": f"rabbitmq://{broker_host}/{destination}",
        "messageType": [
            f"urn:message:{message_type}",
            f"urn:message:MotoFlow.Contracts:{base}",
            "urn:message:MotoFlow.Contracts:IntegrationMessage",
        ],
        "message": body,
        "sentTime": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
        "headers": {},
        "host": {"machineName": socket.gethostname(), "processName": service_name},
    }
    return to_json(envelope).encode("utf-8")


# Topología (la misma que arma MassTransit)


async def declare_fanout(channel: AbstractChannel, name: str) -> aio_pika.abc.AbstractExchange:
    return await channel.declare_exchange(name, ExchangeType.FANOUT, durable=True, auto_delete=False)


async def declare_queue_with_exchange(channel: AbstractChannel, name: str) -> aio_pika.abc.AbstractQueue:
    exchange = await declare_fanout(channel, name)
    queue = await channel.declare_queue(name, durable=True, exclusive=False, auto_delete=False, arguments=CLASSIC_QUEUE)
    await queue.bind(exchange, routing_key="")
    return queue


# Outbox


class OutboxMessageBus:
    def __init__(self, uow: SqlAlchemyUnitOfWork, producer: str) -> None:
        self._uow = uow
        self._producer = producer

    async def publish(self, message: IntegrationMessage) -> None:
        if not self._uow.in_transaction:
            raise RuntimeError("Integration messages are written to the outbox inside a unit of work.")
        message_id = new_id()
        correlation_id = current_correlation_id()
        body = {
            **message.payload,
            "eventId": str(message_id),
            "occurredAt": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
            "correlationId": str(correlation_id),
            "producer": self._producer,
            "version": 1,
        }
        destination = message.destination if message.kind == "command" else message.type
        await self._uow.session.execute(
            text(
                """INSERT INTO outbox_messages (message_id, message_type, kind, destination, correlation_id, body)
                   VALUES (:message_id, :message_type, :kind, :destination, :correlation_id, CAST(:body AS jsonb))"""
            ),
            {
                "message_id": message_id,
                "message_type": message.type,
                "kind": message.kind,
                "destination": destination,
                "correlation_id": correlation_id,
                "body": to_json(body),
            },
        )


class OutboxPublisher:
    """Cada segundo manda a RabbitMQ lo pendiente del outbox, con confirmación del broker."""

    def __init__(self, engine: AsyncEngine, connection: Callable[[], AbstractRobustConnection | None], service_name: str, broker_host: str) -> None:
        self._engine = engine
        self._connection = connection
        self._service_name = service_name
        self._broker_host = broker_host
        self._task: asyncio.Task[None] | None = None

    def start(self) -> None:
        self._task = asyncio.create_task(self._loop())

    async def stop(self) -> None:
        if self._task:
            self._task.cancel()

    async def _loop(self) -> None:
        while True:
            await asyncio.sleep(1)
            try:
                await self._tick()
            except asyncio.CancelledError:
                raise
            except Exception as error:  # noqa: BLE001 - el publicador no se detiene por un error puntual
                log.error("Outbox dispatch failed: %s", error)

    async def _tick(self) -> None:
        connection = self._connection()
        if connection is None or connection.is_closed:
            return
        async with self._engine.begin() as db:
            rows = (
                await db.execute(
                    text(
                        """SELECT id, message_id, message_type, kind, destination, correlation_id, body
                           FROM outbox_messages WHERE sent_at IS NULL ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED"""
                    )
                )
            ).mappings().all()
            if not rows:
                return
            channel = await connection.channel(publisher_confirms=True)
            try:
                for row in rows:
                    if row["kind"] == "command":
                        await declare_queue_with_exchange(channel, row["destination"])
                    exchange = await declare_fanout(channel, row["destination"])
                    body = row["body"] if isinstance(row["body"], dict) else json.loads(row["body"])
                    payload = build_envelope(
                        str(row["message_id"]), row["message_type"], row["kind"], row["destination"],
                        str(row["correlation_id"]) if row["correlation_id"] else None, body,
                        self._service_name, self._broker_host,
                    )
                    await exchange.publish(
                        aio_pika.Message(
                            payload,
                            content_type=CONTENT_TYPE,
                            message_id=str(row["message_id"]),
                            correlation_id=str(row["correlation_id"]) if row["correlation_id"] else None,
                            delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
                        ),
                        routing_key="",
                    )
                    await db.execute(text("UPDATE outbox_messages SET sent_at = now() WHERE id = :id"), {"id": row["id"]})
            finally:
                await channel.close()


# Consumidores


@dataclass(frozen=True)
class Subscription:
    """Cola del servicio. Un comando (enviado directo a la cola) no lleva message_type."""

    queue: str
    handle: Callable[[dict[str, Any], IncomingEnvelope], Awaitable[None]]
    message_type: str | None = None


class RabbitConsumers:
    def __init__(self, uow: SqlAlchemyUnitOfWork, subscriptions: list[Subscription]) -> None:
        self._uow = uow
        self._subscriptions = subscriptions

    async def start(self, connection: AbstractRobustConnection) -> None:
        for subscription in self._subscriptions:
            channel = await connection.channel()
            await channel.set_qos(prefetch_count=16)
            queue = await declare_queue_with_exchange(channel, subscription.queue)
            if subscription.message_type:
                type_exchange = await declare_fanout(channel, subscription.message_type)
                queue_exchange = await declare_fanout(channel, subscription.queue)
                await queue_exchange.bind(type_exchange, routing_key="")
            error_exchange = await declare_fanout(channel, f"{subscription.queue}_error")
            await declare_queue_with_exchange(channel, f"{subscription.queue}_error")
            await queue.consume(self._callback(subscription, channel, error_exchange), no_ack=False)
        log.info("Listening on %s queues", len(self._subscriptions))

    def _callback(self, subscription: Subscription, channel: AbstractChannel, error_exchange: aio_pika.abc.AbstractExchange):  # type: ignore[no-untyped-def]
        async def on_message(message: AbstractIncomingMessage) -> None:
            try:
                envelope = parse_envelope(message.body)
            except Exception as error:  # noqa: BLE001
                log.error("Unreadable message on %s: %s", subscription.queue, error)
                await self._move_to_error(error_exchange, message, error)
                return

            token = use_correlation(envelope.correlation_id)
            try:
                for attempt in range(len(RETRY_DELAYS) + 1):
                    try:
                        await self._handle_once(subscription, envelope)
                        await message.ack()
                        return
                    except Exception as error:  # noqa: BLE001
                        if attempt >= len(RETRY_DELAYS):
                            log.error("Giving up on %s %s after %s retries: %s", subscription.queue, envelope.event_id, attempt, error)
                            await self._move_to_error(error_exchange, message, error)
                            return
                        log.warning("Retrying %s %s (%s): %s", subscription.queue, envelope.event_id, attempt + 1, error)
                        await asyncio.sleep(RETRY_DELAYS[attempt])
            finally:
                reset_correlation(token)

        return on_message

    async def _handle_once(self, subscription: Subscription, envelope: IncomingEnvelope) -> None:
        async def work() -> None:
            inserted = (
                await self._uow.session.execute(
                    text(
                        """INSERT INTO inbox_messages (message_id, consumer, received_at) VALUES (:id, :consumer, now())
                           ON CONFLICT DO NOTHING RETURNING message_id"""
                    ),
                    {"id": envelope.event_id, "consumer": subscription.queue},
                )
            ).first()
            if inserted is None:
                log.info("Skipping duplicate %s on %s", envelope.event_id, subscription.queue)
                return
            await subscription.handle(envelope.message, envelope)

        await self._uow.run(work)
        log.info("Consumed %s %s", subscription.queue, envelope.event_id)

    @staticmethod
    async def _move_to_error(exchange: aio_pika.abc.AbstractExchange, message: AbstractIncomingMessage, error: Exception) -> None:
        headers = dict(message.headers or {})
        headers.update(
            {
                "MT-Reason": "fault",
                "MT-Fault-ExceptionType": type(error).__name__,
                "MT-Fault-Message": str(error),
                "MT-Fault-Timestamp": datetime.now(UTC).isoformat(),
            }
        )
        await exchange.publish(
            aio_pika.Message(
                message.body,
                headers=headers,
                content_type=message.content_type,
                message_id=message.message_id,
                correlation_id=message.correlation_id,
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            ),
            routing_key="",
        )
        await message.ack()
