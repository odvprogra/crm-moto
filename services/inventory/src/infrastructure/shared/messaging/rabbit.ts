import amqp from 'amqplib';
import type { ServiceConfig } from '../config.js';
import { log } from '../context.js';

type Connection = Awaited<ReturnType<typeof amqp.connect>>;
type SetupStep = (connection: Connection) => Promise<void>;

const CLASSIC_QUEUE = { 'x-queue-type': 'classic' };

/**
 * Conexión a RabbitMQ que se recupera sola: si se cae, reintenta cada 3 segundos y vuelve a armar
 * la topología y los consumidores.
 */
export class RabbitConnection {
  private connection: Connection | null = null;
  private readonly setupSteps: SetupStep[] = [];
  private stopping = false;

  constructor(private readonly config: ServiceConfig) {}

  get host(): string {
    return this.config.rabbit.host;
  }

  get current(): Connection | null {
    return this.connection;
  }

  /** Se ejecuta en cada conexión (la primera y las reconexiones). */
  onConnected(step: SetupStep): void {
    this.setupSteps.push(step);
    if (this.connection) {
      step(this.connection).catch((error) => log.error('RabbitMQ setup failed', error));
    }
  }

  start(): void {
    void this.connect();
  }

  async stop(): Promise<void> {
    this.stopping = true;
    await this.connection?.close().catch(() => undefined);
  }

  private async connect(): Promise<void> {
    const { host, port, virtualHost, username, password } = this.config.rabbit;
    const url = `amqp://${encodeURIComponent(username)}:${encodeURIComponent(password)}@${host}:${port}/${encodeURIComponent(virtualHost)}`;
    while (!this.stopping) {
      try {
        const connection = await amqp.connect(url);
        connection.on('error', (error: Error) => log.warn(`RabbitMQ connection error: ${error.message}`));
        connection.on('close', () => {
          this.connection = null;
          if (!this.stopping) {
            log.warn('RabbitMQ connection closed. Reconnecting.');
            setTimeout(() => void this.connect(), 3000);
          }
        });
        this.connection = connection;
        for (const step of this.setupSteps) {
          await step(connection);
        }
        log.info(`Connected to RabbitMQ at ${host}`);
        return;
      } catch (error) {
        log.warn(`RabbitMQ not ready: ${(error as Error).message}. Retrying in 3 seconds.`);
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
  }
}

/** Exchange fanout durable, como los que declara MassTransit. */
export async function assertFanout(channel: amqp.Channel, name: string): Promise<void> {
  await channel.assertExchange(name, 'fanout', { durable: true, autoDelete: false });
}

/** Cola clásica durable con su exchange del mismo nombre (topología de MassTransit). */
export async function assertQueueWithExchange(channel: amqp.Channel, queue: string): Promise<void> {
  await assertFanout(channel, queue);
  await channel.assertQueue(queue, { durable: true, exclusive: false, autoDelete: false, arguments: CLASSIC_QUEUE });
  await channel.bindQueue(queue, queue, '');
}
