import type { Quotation, UnitSnapshot } from './quotations.js';
import type { SellerRef } from './sellers.js';
import { AggregateRoot, DomainException, Guard, type DomainEvent } from './shared/domain.js';

export type ReservationStatus = 'pending' | 'active' | 'rejected' | 'converted' | 'expired' | 'cancelled';

export type ReservationDomainEvent =
  | (DomainEvent & { type: 'ReservationRequested'; reservationId: string; unitId: string; customerId: string })
  | (DomainEvent & {
      type: 'ReservationActivated';
      reservationId: string;
      customerId: string;
      unitId: string;
      motorcycleDescription: string;
      expiresAt: Date;
      seller: SellerRef;
    })
  | (DomainEvent & {
      type: 'ReservationRejected';
      reservationId: string;
      customerId: string;
      unitId: string;
      motorcycleDescription: string;
      seller: SellerRef;
      reason: string;
    })
  | (DomainEvent & {
      type: 'ReservationExpired';
      reservationId: string;
      customerId: string;
      unitId: string;
      motorcycleDescription: string;
      seller: SellerRef;
    })
  | (DomainEvent & { type: 'ReservationCancelled'; reservationId: string; unitId: string; reason: string });

/** Nombre del estado como lo escribe .NET en sus mensajes ("Pending", "Active"...). */
const label = (status: ReservationStatus) => status.charAt(0).toUpperCase() + status.slice(1);

/** Reserva de una unidad por 48 h. El vencimiento lo controla Sales (R4–R6). */
export class Reservation extends AggregateRoot {
  quotationId = '';
  customerId = '';
  customerName = '';
  seller!: SellerRef;
  opportunityId: string | null = null;
  unit!: UnitSnapshot;
  status: ReservationStatus = 'pending';
  requestedAt = new Date(0);
  activatedAt: Date | null = null;
  expiresAt: Date | null = null;
  closedAt: Date | null = null;
  reason: string | null = null;
  unitReleasedAt: Date | null = null;

  static request(quotation: Quotation, now: Date): Reservation {
    if (quotation.status !== 'accepted') {
      throw new DomainException('reservation.quotation_not_accepted', 'Solo se reserva una unidad de una cotización aceptada.');
    }
    const reservation = new Reservation();
    reservation.quotationId = quotation.id;
    reservation.customerId = quotation.customerId;
    reservation.customerName = quotation.customerName;
    reservation.seller = quotation.seller;
    reservation.opportunityId = quotation.opportunityId;
    reservation.unit = { ...quotation.unit };
    reservation.status = 'pending';
    reservation.requestedAt = now;
    reservation.emit({
      type: 'ReservationRequested',
      occurredAt: now,
      reservationId: reservation.id,
      unitId: reservation.unit.unitId,
      customerId: reservation.customerId,
    });
    return reservation;
  }

  activate(now: Date, durationMs: number): void {
    if (this.status === 'active') {
      return;
    }
    this.ensureStatus('pending', 'activar');
    this.status = 'active';
    this.activatedAt = now;
    this.expiresAt = new Date(now.getTime() + durationMs);
    this.emit({
      type: 'ReservationActivated',
      occurredAt: now,
      reservationId: this.id,
      customerId: this.customerId,
      unitId: this.unit.unitId,
      motorcycleDescription: this.unit.description,
      expiresAt: this.expiresAt,
      seller: this.seller,
    });
  }

  reject(reason: string, now: Date): void {
    if (this.status === 'rejected') {
      return;
    }
    this.ensureStatus('pending', 'rechazar');
    this.status = 'rejected';
    this.reason = reason;
    this.closedAt = now;
    this.emit({
      type: 'ReservationRejected',
      occurredAt: now,
      reservationId: this.id,
      customerId: this.customerId,
      unitId: this.unit.unitId,
      motorcycleDescription: this.unit.description,
      seller: this.seller,
      reason,
    });
  }

  expireIfDue(now: Date): boolean {
    if (this.status !== 'active' || this.expiresAt === null || now.getTime() < this.expiresAt.getTime()) {
      return false;
    }
    this.status = 'expired';
    this.closedAt = now;
    this.reason = 'Venció el plazo de la reserva sin confirmar la venta.';
    this.emit({
      type: 'ReservationExpired',
      occurredAt: now,
      reservationId: this.id,
      customerId: this.customerId,
      unitId: this.unit.unitId,
      motorcycleDescription: this.unit.description,
      seller: this.seller,
    });
    return true;
  }

  cancel(reason: string | null, now: Date): void {
    this.ensureStatus('active', 'cancelar');
    this.status = 'cancelled';
    this.reason = Guard.optional(reason) ?? 'Cancelada por el asesor.';
    this.closedAt = now;
    this.emit({ type: 'ReservationCancelled', occurredAt: now, reservationId: this.id, unitId: this.unit.unitId, reason: this.reason });
  }

  convert(customerId: string, now: Date): void {
    if (this.status !== 'active' || this.customerId !== customerId) {
      throw new DomainException('sale.reservation_not_active', 'La venta necesita una reserva activa del mismo cliente.');
    }
    if (this.expiresAt !== null && now.getTime() >= this.expiresAt.getTime()) {
      throw new DomainException('reservation.expired', 'La reserva venció. Vuelve a cotizar la unidad.');
    }
    this.status = 'converted';
    this.closedAt = now;
  }

  recordUnitReleased(now: Date): void {
    this.unitReleasedAt ??= now;
  }

  private ensureStatus(expected: ReservationStatus, action: string): void {
    if (this.status !== expected) {
      throw new DomainException('reservation.invalid_transition', `No se puede ${action} una reserva en estado ${label(this.status)}.`);
    }
  }

  private emit(event: ReservationDomainEvent): void {
    this.raise(event);
  }
}
