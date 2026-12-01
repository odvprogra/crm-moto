import type { DataSource } from 'typeorm';
import { newId } from '../../../domain/shared/domain.js';
import type { IntegrationMessage, MessageBus } from '../../../application/shared/application.js';
import { currentCorrelationId, log } from '../context.js';
import type { TypeOrmUnitOfWork } from '../unit-of-work.js';
import { MASS_TRANSIT_CONTENT_TYPE, buildEnvelope, type OutgoingMessage } from './envelope.js';
import { assertFanout, assertQueueWithExchange, type RabbitConnection } from './rabbit.js';

/**
 * Outbox: el mensaje se guarda en la misma transacción que el cambio de datos, así nunca se pierde.
 * Un publicador en segundo plano lo manda a RabbitMQ después.
 */
export class OutboxMessageBus implements MessageBus {
  constructor(
    private readonly unitOfWork: TypeOrmUnitOfWork,
    private readonly producer: string,
  ) {}

  async publish(message: IntegrationMessage): Promise<void> {
    if (!this.unitOfWork.inTransaction) {
      throw new Error('Integration messages are written to the outbox inside a unit of work.');
    }
    const messageId = newId();
    const correlationId = currentCorrelationId();
    const body = {
      ...message.payload,
      eventId: messageId,
      occurredAt: new Date().toISOString(),
      correlationId,
      producer: this.producer,
      version: 1,
    };
    const destination = message.kind === 'command' ? message.destination! : message.type;
    await this.unitOfWork.manager.query(
      `INSERT INTO outbox_messages (message_id, message_type, kind, destination, correlation_id, body)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [messageId, message.type, message.kind, destination, correlationId, JSON.stringify(body)],
    );
  }
}

interface OutboxRow {
  id: string;
  message_id: string;
  message_type: string;
  kind: 'event' | 'command';
  destination: string;
  correlation_id: string | null;
  body: Record<string, unknown>;
}

/** Cada segundo manda a RabbitMQ lo pendiente del outbox, con confirmación del broker. */
export class OutboxPublisher {
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private readonly declared = new Set<string>();

  constructor(
    private readonly dataSource: DataSource,
    private readonly rabbit: RabbitConnection,
    private readonly serviceName: string,
  ) {
    rabbit.onConnected(async () => this.declared.clear());
  }

  start(intervalMs = 1000): void {
    this.timer = setInterval(() => void this.tick(), intervalMs);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
    }
  }

  private async tick(): Promise<void> {
    const connection = this.rabbit.current;
    if (this.busy || !connection) {
      return;
    }
    this.busy = true;
    try {
      const channel = await connection.createConfirmChannel();
      try {
        await this.dataSource.transaction(async (manager) => {
          const rows = (await manager.query(
            `SELECT id, message_id, message_type, kind, destination, correlation_id, body
             FROM outbox_messages WHERE sent_at IS NULL ORDER BY id LIMIT 50 FOR UPDATE SKIP LOCKED`,
          )) as OutboxRow[];
          for (const row of rows) {
            await this.declare(channel, row);
            const message: OutgoingMessage = {
              messageId: row.message_id,
              type: row.message_type,
              kind: row.kind,
              destination: row.destination,
              correlationId: row.correlation_id,
              body: row.body,
            };
            channel.publish(row.destination, '', buildEnvelope(message, this.serviceName, this.rabbit.host), {
              contentType: MASS_TRANSIT_CONTENT_TYPE,
              messageId: row.message_id,
              correlationId: row.correlation_id ?? undefined,
              persistent: true,
            });
            await channel.waitForConfirms();
            await manager.query('UPDATE outbox_messages SET sent_at = now() WHERE id = $1', [row.id]);
          }
        });
      } finally {
        await channel.close().catch(() => undefined);
      }
    } catch (error) {
      log.error('Outbox dispatch failed', error);
    } finally {
      this.busy = false;
    }
  }

  private async declare(channel: Parameters<typeof assertFanout>[0], row: OutboxRow): Promise<void> {
    if (this.declared.has(row.destination)) {
      return;
    }
    if (row.kind === 'command') {
      await assertQueueWithExchange(channel, row.destination);
    } else {
      await assertFanout(channel, row.destination);
    }
    this.declared.add(row.destination);
  }
}
