import { AggregateRoot, DomainException, Entity, Guard, type DomainEvent } from './shared/domain.js';

/** Código del repuesto: 3 a 30 letras, números o guiones, en mayúsculas. */
export class PartCode {
  private constructor(readonly value: string) {}

  static create(value: string | null | undefined): PartCode {
    const normalized = (value ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{3,30}$/.test(normalized)) {
      throw new DomainException(
        'part.invalid_code',
        'El código debe tener entre 3 y 30 caracteres (letras, números o guiones).',
      );
    }
    return new PartCode(normalized);
  }

  toString(): string {
    return this.value;
  }
}

export type StockReservationStatus = 'pending' | 'active' | 'consumed' | 'released';
export type StockMovementType = 'in' | 'out';

export class StockReservation extends Entity {
  partId = '';
  serviceOrderId = '';
  partUsageId = '';
  quantity = 0;
  quantityConsumed = 0;
  status: StockReservationStatus = 'pending';
  createdAt = new Date(0);
  activatedAt: Date | null = null;
  closedAt: Date | null = null;

  static create(
    partId: string,
    serviceOrderId: string,
    partUsageId: string,
    quantity: number,
    active: boolean,
    now: Date,
  ): StockReservation {
    const reservation = new StockReservation();
    reservation.partId = partId;
    reservation.serviceOrderId = serviceOrderId;
    reservation.partUsageId = partUsageId;
    reservation.quantity = quantity;
    reservation.status = active ? 'active' : 'pending';
    reservation.createdAt = now;
    reservation.activatedAt = active ? now : null;
    return reservation;
  }

  get isOpen(): boolean {
    return this.status === 'pending' || this.status === 'active';
  }

  activate(now: Date): void {
    this.status = 'active';
    this.activatedAt = now;
  }

  consume(quantity: number, now: Date): void {
    this.quantityConsumed = quantity;
    this.status = 'consumed';
    this.closedAt = now;
  }

  release(now: Date): void {
    this.status = 'released';
    this.closedAt = now;
  }
}

export class StockMovement extends Entity {
  partId = '';
  type: StockMovementType = 'in';
  quantity = 0;
  reference = '';
  createdAt = new Date(0);

  static create(partId: string, type: StockMovementType, quantity: number, reference: string, now: Date): StockMovement {
    const movement = new StockMovement();
    movement.partId = partId;
    movement.type = type;
    movement.quantity = quantity;
    movement.reference = reference;
    movement.createdAt = now;
    return movement;
  }
}

interface ReservationEventFields {
  serviceOrderId: string;
  partUsageId: string;
  reservationId: string;
  partId: string;
}

export type InventoryDomainEvent =
  | (DomainEvent & { type: 'PartRegistered'; partId: string; code: string })
  | (DomainEvent & { type: 'StockReplenished'; partId: string; quantity: number; stock: number })
  | (DomainEvent &
      ReservationEventFields & { type: 'PartReserved'; partCode: string; partName: string; quantity: number; unitPrice: number })
  | (DomainEvent &
      ReservationEventFields & {
        type: 'PartReservationPending';
        partCode: string;
        partName: string;
        quantity: number;
        available: number;
        unitPrice: number;
      })
  | (DomainEvent & ReservationEventFields & { type: 'PartConsumed'; quantity: number })
  | (DomainEvent & ReservationEventFields & { type: 'PartReservationReleased'; quantity: number })
  | (DomainEvent & {
      type: 'LowStockDetected';
      partId: string;
      partCode: string;
      partName: string;
      available: number;
      minimumStock: number;
    });

/** Repuesto con su stock, sus reservas abiertas y los movimientos nuevos de esta operación. */
export class Part extends AggregateRoot {
  code!: PartCode;
  name = '';
  unitPrice = 0;
  stock = 0;
  reserved = 0;
  minimumStock = 0;
  rowVersion = 0;
  createdAt = new Date(0);
  updatedAt = new Date(0);
  /** Reservas abiertas (pendientes o activas). Las cerradas no se cargan. */
  reservations: StockReservation[] = [];
  /** Movimientos agregados en esta operación; el historial se lee aparte. */
  movements: StockMovement[] = [];

  get available(): number {
    return this.stock - this.reserved;
  }

  static register(code: PartCode, name: string, unitPrice: number, minimumStock: number, initialStock: number, now: Date): Part {
    const part = new Part();
    part.code = code;
    part.name = validName(name);
    part.unitPrice = Guard.notNegative(unitPrice, 'part.invalid_price', 'El precio no puede ser negativo.');
    part.minimumStock = validMinimum(minimumStock);
    part.createdAt = now;
    part.updatedAt = now;

    if (initialStock < 0) {
      throw new DomainException('part.invalid_quantity', 'El stock inicial no puede ser negativo.');
    }
    if (initialStock > 0) {
      part.stock = initialStock;
      part.movements.push(StockMovement.create(part.id, 'in', initialStock, 'Stock inicial', now));
    }

    part.raiseEvent({ type: 'PartRegistered', occurredAt: now, partId: part.id, code: code.value });
    return part;
  }

  update(name: string, unitPrice: number, minimumStock: number, now: Date): void {
    const availableBefore = this.available;
    const minimumBefore = this.minimumStock;
    this.name = validName(name);
    this.unitPrice = Guard.notNegative(unitPrice, 'part.invalid_price', 'El precio no puede ser negativo.');
    this.minimumStock = validMinimum(minimumStock);
    this.touch(now);
    if (availableBefore >= minimumBefore && this.available < this.minimumStock) {
      this.raiseLowStock(now);
    }
  }

  replenish(quantity: number, reference: string | null | undefined, now: Date): void {
    Guard.positive(quantity, 'part.invalid_quantity', 'La cantidad a reponer debe ser mayor a cero.');
    this.stock += quantity;
    this.movements.push(StockMovement.create(this.id, 'in', quantity, Guard.optional(reference) ?? 'Reposición', now));
    this.touch(now);
    this.raiseEvent({ type: 'StockReplenished', occurredAt: now, partId: this.id, quantity, stock: this.stock });
    this.attendPendingReservations(now);
  }

  reserve(serviceOrderId: string, partUsageId: string, quantity: number, now: Date): void {
    if (this.reservations.some((r) => r.partUsageId === partUsageId)) {
      return;
    }

    Guard.positive(quantity, 'part.invalid_quantity', 'La cantidad pedida debe ser mayor a cero.');
    const availableBefore = this.available;
    const canReserve = this.available >= quantity;
    const reservation = StockReservation.create(this.id, serviceOrderId, partUsageId, quantity, canReserve, now);
    this.reservations.push(reservation);

    if (canReserve) {
      this.reserved += quantity;
      this.raiseReserved(reservation, now);
    } else {
      this.raiseEvent({
        type: 'PartReservationPending',
        occurredAt: now,
        serviceOrderId,
        partUsageId,
        reservationId: reservation.id,
        partId: this.id,
        partCode: this.code.value,
        partName: this.name,
        quantity,
        available: this.available,
        unitPrice: this.unitPrice,
      });
    }

    this.touch(now);
    this.checkLowStock(availableBefore, now);
  }

  consumeForOrder(serviceOrderId: string, quantitiesUsed: ReadonlyMap<string, number>, now: Date): void {
    const availableBefore = this.available;
    for (const reservation of this.openReservationsOf(serviceOrderId)) {
      if (reservation.status === 'pending') {
        this.releaseReservation(reservation, now);
        continue;
      }

      const used = Math.min(Math.max(quantitiesUsed.get(reservation.partUsageId) ?? 0, 0), reservation.quantity);
      this.reserved -= reservation.quantity;
      if (used === 0) {
        reservation.release(now);
        this.raiseReservationEvent('PartReservationReleased', reservation, reservation.quantity, now);
        continue;
      }

      this.stock -= used;
      this.movements.push(StockMovement.create(this.id, 'out', used, `Orden de servicio ${serviceOrderId}`, now));
      reservation.consume(used, now);
      this.raiseReservationEvent('PartConsumed', reservation, used, now);
      if (used < reservation.quantity) {
        this.raiseReservationEvent('PartReservationReleased', reservation, reservation.quantity - used, now);
      }
    }

    this.touch(now);
    this.checkLowStock(availableBefore, now);
  }

  releaseForOrder(serviceOrderId: string, now: Date): void {
    for (const reservation of this.openReservationsOf(serviceOrderId)) {
      this.releaseReservation(reservation, now);
    }
    this.touch(now);
    this.attendPendingReservations(now);
  }

  private releaseReservation(reservation: StockReservation, now: Date): void {
    if (reservation.status === 'active') {
      this.reserved -= reservation.quantity;
    }
    reservation.release(now);
    this.raiseReservationEvent('PartReservationReleased', reservation, reservation.quantity, now);
  }

  private attendPendingReservations(now: Date): void {
    const pending = this.reservations
      .filter((r) => r.status === 'pending')
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    for (const reservation of pending) {
      if (this.available < reservation.quantity) {
        break;
      }
      reservation.activate(now);
      this.reserved += reservation.quantity;
      this.raiseReserved(reservation, now);
    }
  }

  private openReservationsOf(serviceOrderId: string): StockReservation[] {
    return this.reservations.filter((r) => r.serviceOrderId === serviceOrderId && r.isOpen);
  }

  private raiseReserved(reservation: StockReservation, now: Date): void {
    this.raiseEvent({
      type: 'PartReserved',
      occurredAt: now,
      serviceOrderId: reservation.serviceOrderId,
      partUsageId: reservation.partUsageId,
      reservationId: reservation.id,
      partId: this.id,
      partCode: this.code.value,
      partName: this.name,
      quantity: reservation.quantity,
      unitPrice: this.unitPrice,
    });
  }

  private raiseReservationEvent(
    type: 'PartConsumed' | 'PartReservationReleased',
    reservation: StockReservation,
    quantity: number,
    now: Date,
  ): void {
    this.raiseEvent({
      type,
      occurredAt: now,
      serviceOrderId: reservation.serviceOrderId,
      partUsageId: reservation.partUsageId,
      reservationId: reservation.id,
      partId: this.id,
      quantity,
    });
  }

  private checkLowStock(availableBefore: number, now: Date): void {
    if (availableBefore >= this.minimumStock && this.available < this.minimumStock) {
      this.raiseLowStock(now);
    }
  }

  private raiseLowStock(now: Date): void {
    this.raiseEvent({
      type: 'LowStockDetected',
      occurredAt: now,
      partId: this.id,
      partCode: this.code.value,
      partName: this.name,
      available: this.available,
      minimumStock: this.minimumStock,
    });
  }

  private raiseEvent(event: InventoryDomainEvent): void {
    this.raise(event);
  }

  private touch(now: Date): void {
    this.updatedAt = now;
    this.rowVersion++;
  }
}

function validName(name: string): string {
  return Guard.required(name, 'part.name_required', 'El nombre del repuesto es obligatorio.');
}

function validMinimum(minimumStock: number): number {
  if (!Number.isInteger(minimumStock) || minimumStock < 0) {
    throw new DomainException('part.invalid_minimum', 'El stock mínimo no puede ser negativo.');
  }
  return minimumStock;
}
