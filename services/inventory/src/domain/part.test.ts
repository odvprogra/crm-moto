import { describe, expect, it } from 'vitest';
import { DomainException } from './shared/domain.js';
import { Part, PartCode, type InventoryDomainEvent } from './part.js';

const now = new Date('2026-11-07T12:00:00Z');
const order = '0196f0a0-0000-7000-8000-000000000001';
let sequence = 0;
const usage = () => `0196f0a0-0000-7000-8000-${String(++sequence).padStart(12, '0')}`;

function newPart(stock: number, minimum = 2): Part {
  const part = Part.register(PartCode.create('fil-ace-01'), 'Filtro de aceite', 45, minimum, stock, now);
  part.clearDomainEvents();
  return part;
}

const events = (part: Part) => part.domainEvents as InventoryDomainEvent[];
const ofType = <T extends InventoryDomainEvent['type']>(part: Part, type: T) =>
  events(part).filter((e): e is Extract<InventoryDomainEvent, { type: T }> => e.type === type);

describe('Part', () => {
  it('reserving with enough stock increases the reserved quantity', () => {
    const part = newPart(10);

    part.reserve(order, usage(), 3, now);

    expect(part.reserved).toBe(3);
    expect(part.available).toBe(7);
    expect(ofType(part, 'PartReserved')).toHaveLength(1);
  });

  it('a reservation is all or nothing and stays pending without stock', () => {
    const part = newPart(2);

    part.reserve(order, usage(), 4, now);

    expect(part.reserved).toBe(0);
    expect(part.available).toBe(2);
    expect(events(part)).toHaveLength(1);
    expect(ofType(part, 'PartReservationPending')[0]!.available).toBe(2);
  });

  it('replenishing stock attends pending requests in arrival order', () => {
    const part = newPart(0, 0);
    const first = usage();
    const second = usage();
    part.reserve(order, first, 2, now);
    part.reserve('0196f0a0-0000-7000-8000-0000000000ff', second, 3, new Date(now.getTime() + 60_000));
    part.clearDomainEvents();

    part.replenish(4, 'Compra', new Date(now.getTime() + 3_600_000));

    const reserved = ofType(part, 'PartReserved');
    expect(reserved).toHaveLength(1);
    expect(reserved[0]!.partUsageId).toBe(first);
    expect(part.reserved).toBe(2);
    expect(part.available).toBe(2);
  });

  it('completing the service consumes what was used and releases the rest', () => {
    const part = newPart(10);
    const used = usage();
    part.reserve(order, used, 3, now);
    part.clearDomainEvents();

    part.consumeForOrder(order, new Map([[used, 2]]), now);

    expect(part.stock).toBe(8);
    expect(part.reserved).toBe(0);
    expect(ofType(part, 'PartConsumed')[0]!.quantity).toBe(2);
    expect(ofType(part, 'PartReservationReleased')[0]!.quantity).toBe(1);
  });

  it('cancelling the order releases its reservations', () => {
    const part = newPart(5);
    part.reserve(order, usage(), 3, now);

    part.releaseForOrder(order, now);

    expect(part.reserved).toBe(0);
    expect(part.stock).toBe(5);
    expect(ofType(part, 'PartReservationReleased')).toHaveLength(1);
  });

  it('low stock is detected when the available quantity crosses the minimum', () => {
    const part = newPart(5, 3);

    part.reserve(order, usage(), 1, now);
    expect(ofType(part, 'LowStockDetected')).toHaveLength(0);

    part.reserve(order, usage(), 2, now);
    expect(ofType(part, 'LowStockDetected')).toHaveLength(1);
  });

  it('the same part usage is reserved only once', () => {
    const part = newPart(10);
    const same = usage();

    part.reserve(order, same, 2, now);
    part.reserve(order, same, 2, now);

    expect(part.reserved).toBe(2);
  });

  it('replenishing requires a positive quantity', () => {
    const part = newPart(1);

    expect(() => part.replenish(0, null, now)).toThrowError(DomainException);
    try {
      part.replenish(0, null, now);
    } catch (error) {
      expect((error as DomainException).code).toBe('part.invalid_quantity');
    }
  });

  it('the part code is normalized and validated', () => {
    expect(PartCode.create(' fil-ace-01 ').value).toBe('FIL-ACE-01');
    expect(() => PartCode.create('x')).toThrowError(DomainException);
  });
});
