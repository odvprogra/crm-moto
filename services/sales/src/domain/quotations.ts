import type { Customer } from './customers.js';
import type { Opportunity } from './opportunities.js';
import type { SellerRef } from './sellers.js';
import { AggregateRoot, DomainException, Entity, Guard, roundMoney, type DomainEvent } from './shared/domain.js';

export type QuotationStatus = 'created' | 'sent' | 'accepted' | 'rejected' | 'expired';
export const DISCOUNT_TYPES = ['none', 'percentage', 'amount'] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

/** Datos de la unidad congelados al cotizar (patrón Snapshot): el precio no cambia después. */
export interface UnitSnapshot {
  unitId: string;
  identifier: string;
  description: string;
  color: string;
  price: number;
}

// Descuento como estrategia: cada tipo sabe calcular su monto.

export abstract class Discount {
  abstract readonly type: DiscountType;
  abstract readonly value: number;
  abstract amountFor(subtotal: number): number;

  static from(type: DiscountType, value: number): Discount {
    switch (type) {
      case 'none':
        return new NoDiscount();
      case 'percentage':
        return new PercentageDiscount(value);
      case 'amount':
        return new AmountDiscount(value);
      default:
        throw new DomainException('quotation.invalid_discount', 'El tipo de descuento no es válido.');
    }
  }
}

export class NoDiscount extends Discount {
  readonly type = 'none' as const;
  readonly value = 0;

  amountFor(): number {
    return 0;
  }
}

export class PercentageDiscount extends Discount {
  readonly type = 'percentage' as const;
  readonly value: number;

  constructor(percent: number) {
    super();
    if (percent <= 0 || percent > 100) {
      throw new DomainException('quotation.invalid_discount', 'El porcentaje de descuento debe estar entre 0 y 100.');
    }
    this.value = percent;
  }

  amountFor(subtotal: number): number {
    return roundMoney((subtotal * this.value) / 100);
  }
}

export class AmountDiscount extends Discount {
  readonly type = 'amount' as const;
  readonly value: number;

  constructor(amount: number) {
    super();
    if (amount <= 0) {
      throw new DomainException('quotation.invalid_discount', 'El descuento debe ser mayor a cero.');
    }
    this.value = roundMoney(amount);
  }

  amountFor(subtotal: number): number {
    if (this.value > subtotal) {
      throw new DomainException('quotation.invalid_discount', 'El descuento no puede superar el subtotal.');
    }
    return this.value;
  }
}

export interface QuotationItemDraft {
  description: string;
  quantity: number;
  unitPrice: number;
}

export class QuotationItem extends Entity {
  quotationId = '';
  description = '';
  quantity = 0;
  unitPrice = 0;

  static create(quotationId: string, draft: QuotationItemDraft): QuotationItem {
    const item = new QuotationItem();
    item.quotationId = quotationId;
    item.description = Guard.required(draft.description, 'quotation.item_description_required', 'Cada ítem necesita una descripción.');
    item.quantity = Guard.positive(draft.quantity, 'quotation.invalid_item_quantity', 'La cantidad de cada ítem debe ser mayor a cero.');
    item.unitPrice = Guard.notNegative(draft.unitPrice, 'quotation.invalid_item_price', 'El precio de cada ítem no puede ser negativo.');
    return item;
  }

  get total(): number {
    return roundMoney(this.quantity * this.unitPrice);
  }
}

export type QuotationDomainEvent =
  | (DomainEvent & { type: 'QuotationCreated'; quotationId: string; number: string; opportunityId: string | null })
  | (DomainEvent & {
      type: 'QuotationSent';
      quotationId: string;
      number: string;
      customerId: string;
      motorcycleDescription: string;
      total: number;
      validUntil: Date;
      seller: SellerRef;
    })
  | (DomainEvent & { type: 'QuotationAccepted'; quotationId: string })
  | (DomainEvent & { type: 'QuotationRejected'; quotationId: string })
  | (DomainEvent & { type: 'QuotationExpired'; quotationId: string });

const DAY_MS = 24 * 60 * 60 * 1000;

/** Cotización de una sola unidad con ítems adicionales y descuento; vence a los 7 días (R1–R3). */
export class Quotation extends AggregateRoot {
  number = '';
  customerId = '';
  customerName = '';
  seller!: SellerRef;
  opportunityId: string | null = null;
  unit!: UnitSnapshot;
  items: QuotationItem[] = [];
  discountType: DiscountType = 'none';
  discountValue = 0;
  subtotal = 0;
  discountAmount = 0;
  total = 0;
  status: QuotationStatus = 'created';
  validUntil = new Date(0);
  createdAt = new Date(0);
  sentAt: Date | null = null;
  acceptedAt: Date | null = null;
  closedAt: Date | null = null;
  reservationId: string | null = null;

  static create(
    number: string,
    customer: Customer,
    seller: SellerRef,
    opportunity: Opportunity | null,
    unit: UnitSnapshot,
    unitIsAvailable: boolean,
    items: QuotationItemDraft[],
    discount: Discount,
    now: Date,
    validityDays: number,
  ): Quotation {
    if (!unitIsAvailable) {
      throw new DomainException('quotation.unit_not_available', 'La unidad elegida no está disponible.');
    }
    if (opportunity !== null && (!opportunity.isOpen || opportunity.customerId !== customer.id)) {
      throw new DomainException(
        'quotation.opportunity_invalid',
        'La oportunidad debe estar abierta y pertenecer al mismo cliente de la cotización.',
      );
    }

    const quotation = new Quotation();
    quotation.number = number;
    quotation.customerId = customer.id;
    quotation.customerName = customer.fullName;
    quotation.seller = opportunity?.seller ?? seller;
    quotation.opportunityId = opportunity?.id ?? null;
    quotation.unit = { ...unit };
    quotation.discountType = discount.type;
    quotation.discountValue = discount.value;
    quotation.status = 'created';
    quotation.validUntil = new Date(now.getTime() + validityDays * DAY_MS);
    quotation.createdAt = now;
    quotation.items = items.map((item) => QuotationItem.create(quotation.id, item));
    quotation.subtotal = roundMoney(unit.price + quotation.items.reduce((sum, item) => sum + item.total, 0));
    quotation.discountAmount = discount.amountFor(quotation.subtotal);
    quotation.total = roundMoney(quotation.subtotal - quotation.discountAmount);
    quotation.emit({ type: 'QuotationCreated', occurredAt: now, quotationId: quotation.id, number, opportunityId: quotation.opportunityId });
    return quotation;
  }

  send(now: Date): void {
    this.ensureOpen(now);
    if (this.status === 'sent') {
      return;
    }
    this.status = 'sent';
    this.sentAt = now;
    this.emit({
      type: 'QuotationSent',
      occurredAt: now,
      quotationId: this.id,
      number: this.number,
      customerId: this.customerId,
      motorcycleDescription: this.unit.description,
      total: this.total,
      validUntil: this.validUntil,
      seller: this.seller,
    });
  }

  accept(now: Date): void {
    this.ensureOpen(now);
    this.status = 'accepted';
    this.acceptedAt = now;
    this.closedAt = now;
    this.emit({ type: 'QuotationAccepted', occurredAt: now, quotationId: this.id });
  }

  reject(now: Date): void {
    this.ensureOpen(now);
    this.status = 'rejected';
    this.closedAt = now;
    this.emit({ type: 'QuotationRejected', occurredAt: now, quotationId: this.id });
  }

  expireIfDue(now: Date): boolean {
    if (!this.isOpen || now.getTime() <= this.validUntil.getTime()) {
      return false;
    }
    this.status = 'expired';
    this.closedAt = now;
    this.emit({ type: 'QuotationExpired', occurredAt: now, quotationId: this.id });
    return true;
  }

  attachReservation(reservationId: string): void {
    this.reservationId = reservationId;
  }

  reopenAfterReservationRejected(reservationId: string, now: Date): void {
    if (this.status !== 'accepted' || this.reservationId !== reservationId) {
      return;
    }
    this.reservationId = null;
    this.acceptedAt = null;
    this.closedAt = null;
    if (now.getTime() > this.validUntil.getTime()) {
      this.status = 'expired';
      this.closedAt = now;
      this.emit({ type: 'QuotationExpired', occurredAt: now, quotationId: this.id });
      return;
    }
    this.status = this.sentAt !== null ? 'sent' : 'created';
  }

  private get isOpen(): boolean {
    return this.status === 'created' || this.status === 'sent';
  }

  private ensureOpen(now: Date): void {
    if (!this.isOpen) {
      throw new DomainException('quotation.closed', 'La cotización ya fue aceptada, rechazada o venció; no se puede modificar.');
    }
    if (now.getTime() > this.validUntil.getTime()) {
      throw new DomainException('quotation.expired', 'La cotización venció. Crea una nueva.');
    }
  }

  private emit(event: QuotationDomainEvent): void {
    this.raise(event);
  }
}
