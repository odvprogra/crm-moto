import { hostname } from 'node:os';
import { EMPTY_ID } from '../../../domain/shared/domain.js';

/**
 * Sobre de los mensajes en RabbitMQ. MotoFlow usa el formato de MassTransit porque Identity y
 * Workshop siguen en .NET (Diagrama_Arquitectura.md §5.1).
 */
export const MASS_TRANSIT_CONTENT_TYPE = 'application/vnd.masstransit+json';

export interface IncomingEnvelope {
  messageId: string;
  eventId: string;
  correlationId: string | null;
  producer: string | null;
  message: Record<string, unknown>;
}

/** Lee un mensaje con sobre de MassTransit, o un JSON plano si algún productor lo manda así. */
export function parseEnvelope(body: Buffer): IncomingEnvelope {
  const root = JSON.parse(body.toString('utf8')) as Record<string, unknown>;
  const message =
    root.message && typeof root.message === 'object' && !Array.isArray(root.message)
      ? (root.message as Record<string, unknown>)
      : root;

  const messageId = asId(root.messageId) ?? asId(message.eventId);
  const eventId = asId(message.eventId) ?? messageId;
  if (!eventId || !messageId) {
    throw new Error('The message has neither eventId nor messageId.');
  }
  const correlationId = asId(message.correlationId) ?? asId(root.correlationId);
  return {
    messageId,
    eventId,
    correlationId,
    producer: typeof message.producer === 'string' ? message.producer : null,
    message,
  };
}

export interface OutgoingMessage {
  messageId: string;
  type: string;
  kind: 'event' | 'command';
  destination: string;
  correlationId: string | null;
  body: Record<string, unknown>;
}

/** Arma el sobre de MassTransit para publicar o enviar un mensaje. */
export function buildEnvelope(message: OutgoingMessage, serviceName: string, brokerHost: string): Buffer {
  const base = message.kind === 'event' ? 'IntegrationEvent' : 'IntegrationCommand';
  const envelope = {
    messageId: message.messageId,
    correlationId: message.correlationId,
    conversationId: message.correlationId,
    sourceAddress: `rabbitmq://${brokerHost}/${serviceName}`,
    destinationAddress: `rabbitmq://${brokerHost}/${message.destination}`,
    messageType: [
      `urn:message:${message.type}`,
      `urn:message:MotoFlow.Contracts:${base}`,
      'urn:message:MotoFlow.Contracts:IntegrationMessage',
    ],
    message: message.body,
    sentTime: new Date().toISOString(),
    headers: {},
    host: { machineName: hostname(), processName: serviceName, frameworkVersion: process.version },
  };
  return Buffer.from(JSON.stringify(envelope), 'utf8');
}

function asId(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim() === '' || value === EMPTY_ID) {
    return null;
  }
  return value;
}
