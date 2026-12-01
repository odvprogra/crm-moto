import type { Customer } from './customers.js';
import type { Quotation, UnitSnapshot } from './quotations.js';
import type { Reservation } from './reservations.js';
import type { SellerRef } from './sellers.js';
import { AggregateRoot, DomainException, Guard, type DomainEvent } from './shared/domain.js';

export type SaleStatus = 'confirmed' | 'ready_for_delivery' | 'delivered' | 'cancelled';
export const PAYMENT_METHODS = ['cash', 'transfer', 'card'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface SimulatedPayment {
  method: PaymentMethod;
  reference: string;
  approved: boolean;
  message: string;
}

export type SaleDomainEvent =
  | (DomainEvent & { type: 'PaymentSimulated'; saleId: string; method: PaymentMethod; reference: string; amount: number })
  | (DomainEvent & {
      type: 'SaleConfirmed';
      saleId: string;
      number: string;
      reservationId: string;
      customerId: string;
      unitId: string;
      motorcycleDescription: string;
      total: number;
      seller: SellerRef;
      opportunityId: string | null;
    })
  | (DomainEvent & { type: 'SaleReadyForDelivery'; saleId: string })
  | (DomainEvent & {
      type: 'MotorcycleDelivered';
      saleId: string;
      number: string;
      customerId: string;
      customerName: string;
      unitId: string;
      motorcycleDescription: string;
      deliveredAt: Date;
      seller: SellerRef;
    })
  | (DomainEvent & {
      type: 'SaleCancelled';
      saleId: string;
      number: string;
      customerId: string;
      unitId: string;
      motorcycleDescription: string;
      reason: string;
      seller: SellerRef;
      opportunityId: string | null;
    });

/** Venta: se confirma con pago simulado y una reserva activa; se entrega solo con la unidad VENDIDA (R6–R10). */
export class Sale extends AggregateRoot {
  number = '';
  reservationId = '';
  quotationId = '';
  customerId = '';
  customerName = '';
  seller!: SellerRef;
  opportunityId: string | null = null;
  unit!: UnitSnapshot;
  total = 0;
  paymentMethod: PaymentMethod = 'cash';
  paymentReference = '';
  status: SaleStatus = 'confirmed';
  confirmedAt = new Date(0);
  readyForDeliveryAt: Date | null = null;
  deliveredAt: Date | null = null;
  deliveryNotes: string | null = null;
  ownerAssignedAt: Date | null = null;
  cancelledAt: Date | null = null;
  cancelReason: string | null = null;
  unitReleasedAt: Date | null = null;

  static confirm(
    number: string,
    reservation: Reservation,
    customer: Customer,
    quotation: Quotation,
    payment: SimulatedPayment,
    now: Date,
  ): Sale {
    if (customer.type !== 'customer') {
      throw new DomainException(
        'sale.customer_is_prospect',
        'Convierte al prospecto en cliente (con CI o NIT) antes de confirmar la venta.',
      );
    }
    if (quotation.id !== reservation.quotationId) {
      throw new DomainException('sale.quotation_mismatch', 'La cotización no corresponde a la reserva.');
    }
    if (!payment.approved) {
      throw new DomainException('sale.payment_rejected', payment.message);
    }

    reservation.convert(customer.id, now);

    const sale = new Sale();
    sale.number = number;
    sale.reservationId = reservation.id;
    sale.quotationId = quotation.id;
    sale.customerId = customer.id;
    sale.customerName = customer.fullName;
    sale.seller = reservation.seller;
    sale.opportunityId = reservation.opportunityId;
    sale.unit = { ...reservation.unit };
    sale.total = quotation.total;
    sale.paymentMethod = payment.method;
    sale.paymentReference = payment.reference;
    sale.status = 'confirmed';
    sale.confirmedAt = now;
    sale.emit({
      type: 'PaymentSimulated',
      occurredAt: now,
      saleId: sale.id,
      method: payment.method,
      reference: payment.reference,
      amount: sale.total,
    });
    sale.emit({
      type: 'SaleConfirmed',
      occurredAt: now,
      saleId: sale.id,
      number,
      reservationId: reservation.id,
      customerId: customer.id,
      unitId: sale.unit.unitId,
      motorcycleDescription: sale.unit.description,
      total: sale.total,
      seller: sale.seller,
      opportunityId: sale.opportunityId,
    });
    return sale;
  }

  registerUnitSold(now: Date): void {
    if (this.status !== 'confirmed') {
      return;
    }
    this.status = 'ready_for_delivery';
    this.readyForDeliveryAt = now;
    this.emit({ type: 'SaleReadyForDelivery', occurredAt: now, saleId: this.id });
  }

  deliver(notes: string | null, now: Date): void {
    if (this.status === 'confirmed') {
      throw new DomainException(
        'sale.unit_not_confirmed',
        'La unidad todavía no figura como vendida. Espera unos segundos y vuelve a intentarlo.',
      );
    }
    if (this.status !== 'ready_for_delivery') {
      throw new DomainException('sale.invalid_transition', 'Solo se entrega una venta lista para entrega.');
    }
    this.status = 'delivered';
    this.deliveredAt = now;
    this.deliveryNotes = Guard.optional(notes);
    this.emit({
      type: 'MotorcycleDelivered',
      occurredAt: now,
      saleId: this.id,
      number: this.number,
      customerId: this.customerId,
      customerName: this.customerName,
      unitId: this.unit.unitId,
      motorcycleDescription: this.unit.description,
      deliveredAt: now,
      seller: this.seller,
    });
  }

  cancel(reason: string, now: Date): void {
    if (this.status !== 'confirmed' && this.status !== 'ready_for_delivery') {
      throw new DomainException('sale.cannot_cancel', 'Solo se cancela una venta que todavía no se entregó.');
    }
    this.cancelReason = Guard.required(reason, 'sale.cancel_reason_required', 'Indica el motivo de la cancelación.');
    this.status = 'cancelled';
    this.cancelledAt = now;
    this.emit({
      type: 'SaleCancelled',
      occurredAt: now,
      saleId: this.id,
      number: this.number,
      customerId: this.customerId,
      unitId: this.unit.unitId,
      motorcycleDescription: this.unit.description,
      reason: this.cancelReason,
      seller: this.seller,
      opportunityId: this.opportunityId,
    });
  }

  recordOwnerAssigned(now: Date): void {
    this.ownerAssignedAt ??= now;
  }

  recordUnitReleased(now: Date): void {
    this.unitReleasedAt ??= now;
  }

  private emit(event: SaleDomainEvent): void {
    this.raise(event);
  }
}
