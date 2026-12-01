import type amqp from 'amqplib';
import type { UnitOfWork } from '../../../application/shared/application.js';
import { log, runWithCorrelation } from '../context.js';
import type { TypeOrmUnitOfWork } from '../unit-of-work.js';
import { parseEnvelope, type IncomingEnvelope } from './envelope.js';
import { assertFanout, assertQueueWithExchange, type RabbitConnection } from './rabbit.js';

/**
 * Una cola del servicio suscrita a un tipo de mensaje.
 * - queue: cola propia, por ejemplo "inventory-part-requested" (mismo nombre que en .NET).
 * - messageType: exchange del mensaje, por ejemplo "MotoFlow.Contracts.Workshop:PartRequested".
 *   Un comando (enviado directo a la cola) no lleva messageType.
 */
export interface Subscription {
  queue: string;
  messageType?: string;
  handle: (message: Record<string, unknown>, envelope: IncomingEnvelope) => Promise<void>;
}

const RETRY_DELAYS_MS = [500, 2000, 5000];

/**
 * Consumidores con la topología de MassTransit (exchange del tipo → exchange de la cola → cola),
 * inbox para no aplicar dos veces el mismo mensaje, 3 reintentos y, si sigue fallando, "cola_error".
 */
export class RabbitConsumers {
  constructor(
    private readonly rabbit: RabbitConnection,
    private readonly unitOfWork: TypeOrmUnitOfWork,
    private readonly subscriptions: Subscription[],
  ) {}

  start(): void {
    this.rabbit.onConnected(async (connection) => {
      for (const subscription of this.subscriptions) {
        const channel = await connection.createChannel();
        await this.declare(channel, subscription);
        await channel.prefetch(16);
        await channel.consume(subscription.queue, (message) => {
          if (message) {
            void this.consume(channel, subscription, message);
          }
        });
      }
      log.info(`Listening on ${this.subscriptions.length} queues`);
    });
  }

  private async declare(channel: amqp.Channel, subscription: Subscription): Promise<void> {
    await assertQueueWithExchange(channel, subscription.queue);
    if (subscription.messageType) {
      await assertFanout(channel, subscription.messageType);
      await channel.bindExchange(subscription.queue, subscription.messageType, '');
    }
    await assertQueueWithExchange(channel, `${subscription.queue}_error`);
  }

  private async consume(channel: amqp.Channel, subscription: Subscription, message: amqp.ConsumeMessage): Promise<void> {
    let envelope: IncomingEnvelope;
    try {
      envelope = parseEnvelope(message.content);
    } catch (error) {
      log.error(`Unreadable message on ${subscription.queue}`, error);
      this.moveToErrorQueue(channel, subscription, message, error as Error);
      return;
    }

    await runWithCorrelation(envelope.correlationId, async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          await this.handleOnce(subscription, envelope);
          channel.ack(message);
          return;
        } catch (error) {
          if (attempt >= RETRY_DELAYS_MS.length) {
            log.error(`Giving up on ${subscription.queue} ${envelope.eventId} after ${attempt} retries`, error);
            this.moveToErrorQueue(channel, subscription, message, error as Error);
            return;
          }
          log.warn(`Retrying ${subscription.queue} ${envelope.eventId} (${attempt + 1}): ${(error as Error).message}`);
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAYS_MS[attempt]));
        }
      }
    });
  }

  private async handleOnce(subscription: Subscription, envelope: IncomingEnvelope): Promise<void> {
    await (this.unitOfWork as UnitOfWork).run(async () => {
      const inserted = (await this.unitOfWork.manager.query(
        `INSERT INTO inbox_messages (message_id, consumer, received_at) VALUES ($1, $2, now())
         ON CONFLICT DO NOTHING RETURNING message_id`,
        [envelope.eventId, subscription.queue],
      )) as unknown[];
      if (inserted.length === 0) {
        log.info(`Skipping duplicate ${envelope.eventId} on ${subscription.queue}`);
        return;
      }
      await subscription.handle(envelope.message, envelope);
    });
    log.info(`Consumed ${subscription.queue} ${envelope.eventId}`);
  }

  private moveToErrorQueue(channel: amqp.Channel, subscription: Subscription, message: amqp.ConsumeMessage, error: Error): void {
    channel.publish(`${subscription.queue}_error`, '', message.content, {
      ...message.properties,
      headers: {
        ...(message.properties.headers ?? {}),
        'MT-Reason': 'fault',
        'MT-Fault-ExceptionType': error.name,
        'MT-Fault-Message': error.message,
        'MT-Fault-Timestamp': new Date().toISOString(),
      },
    });
    channel.ack(message);
  }
}
