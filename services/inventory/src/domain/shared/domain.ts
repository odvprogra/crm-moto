import { randomBytes } from 'node:crypto';

/** Regla de negocio incumplida. El código es estable porque el frontend lo usa. */
export class DomainException extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'DomainException';
  }
}

/** Algo relevante que pasó dentro del servicio. Los eventos de integración salen de aquí. */
export interface DomainEvent {
  readonly type: string;
  readonly occurredAt: Date;
}

/** UUID versión 7 (ordenado por tiempo), igual que Guid.CreateVersion7 en .NET. */
export function newId(): string {
  const bytes = randomBytes(16);
  const millis = BigInt(Date.now());
  for (let i = 0; i < 6; i++) {
    bytes[i] = Number((millis >> BigInt(8 * (5 - i))) & 0xffn);
  }
  bytes[6] = (bytes[6]! & 0x0f) | 0x70;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export const EMPTY_ID = '00000000-0000-0000-0000-000000000000';

export abstract class Entity {
  id: string = newId();
}

export abstract class AggregateRoot extends Entity {
  private pendingEvents?: DomainEvent[];

  protected raise(event: DomainEvent): void {
    (this.pendingEvents ??= []).push(event);
  }

  /** Devuelve los eventos pendientes y los limpia. */
  pullDomainEvents(): DomainEvent[] {
    const events = this.pendingEvents ?? [];
    this.pendingEvents = [];
    return events;
  }

  get domainEvents(): readonly DomainEvent[] {
    return this.pendingEvents ?? [];
  }

  clearDomainEvents(): void {
    this.pendingEvents = [];
  }
}

export const Guard = {
  required(value: string | null | undefined, code: string, message: string): string {
    if (value === null || value === undefined || value.trim() === '') {
      throw new DomainException(code, message);
    }
    return value.trim();
  },

  optional(value: string | null | undefined): string | null {
    return value === null || value === undefined || value.trim() === '' ? null : value.trim();
  },

  notNegative(value: number, code: string, message: string): number {
    if (!Number.isFinite(value) || value < 0) {
      throw new DomainException(code, message);
    }
    return roundMoney(value);
  },

  positive(value: number, code: string, message: string): number {
    if (!Number.isInteger(value) || value <= 0) {
      throw new DomainException(code, message);
    }
    return value;
  },
};

/** Redondeo a centavos. */
export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
