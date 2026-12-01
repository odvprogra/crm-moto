import { describe, expect, it } from 'vitest';
import { buildEnvelope, parseEnvelope } from './envelope.js';

describe('MassTransit envelope', () => {
  it('reads a message published by a .NET service', () => {
    const body = Buffer.from(
      JSON.stringify({
        messageId: '0196f0a0-0000-7000-8000-000000000001',
        correlationId: '0196f0a0-0000-7000-8000-0000000000cc',
        messageType: ['urn:message:MotoFlow.Contracts.Workshop:PartRequested'],
        message: {
          serviceOrderId: '0196f0a0-0000-7000-8000-0000000000aa',
          partUsageId: '0196f0a0-0000-7000-8000-0000000000bb',
          partId: '0196f0a0-0000-7000-8000-0000000000dd',
          quantity: 2,
          eventId: '0196f0a0-0000-7000-8000-000000000001',
          correlationId: '0196f0a0-0000-7000-8000-0000000000cc',
          producer: 'workshop',
          version: 1,
        },
      }),
    );

    const envelope = parseEnvelope(body);

    expect(envelope.eventId).toBe('0196f0a0-0000-7000-8000-000000000001');
    expect(envelope.correlationId).toBe('0196f0a0-0000-7000-8000-0000000000cc');
    expect(envelope.producer).toBe('workshop');
    expect(envelope.message.quantity).toBe(2);
  });

  it('builds the envelope a .NET consumer expects', () => {
    const raw = buildEnvelope(
      {
        messageId: '0196f0a0-0000-7000-8000-000000000002',
        type: 'MotoFlow.Contracts.Inventory:PartReserved',
        kind: 'event',
        destination: 'MotoFlow.Contracts.Inventory:PartReserved',
        correlationId: '0196f0a0-0000-7000-8000-0000000000cc',
        body: { partId: 'x', quantity: 1 },
      },
      'inventory',
      'rabbitmq',
    );

    const envelope = JSON.parse(raw.toString('utf8'));
    expect(envelope.messageType[0]).toBe('urn:message:MotoFlow.Contracts.Inventory:PartReserved');
    expect(envelope.messageType).toContain('urn:message:MotoFlow.Contracts:IntegrationEvent');
    expect(envelope.message.quantity).toBe(1);
    expect(parseEnvelope(raw).eventId).toBe('0196f0a0-0000-7000-8000-000000000002');
  });
});
