import { describe, expect, it } from 'vitest';
import { Customer, DocumentId, Email } from './customers.js';
import type { SalesDomainEvent } from './events.js';
import { AmountDiscount, NoDiscount, PercentageDiscount, Quotation, type Discount, type QuotationItemDraft } from './quotations.js';
import { Reservation } from './reservations.js';
import { Sale, type SimulatedPayment } from './sales.js';
import { SellerRef } from './sellers.js';
import { DomainException, type AggregateRoot } from './shared/domain.js';

const now = new Date('2026-11-07T12:00:00Z');
const hours = (h: number) => new Date(now.getTime() + h * 3_600_000);
const unit = { unitId: '0196f0a0-0000-7000-8000-0000000000aa', identifier: 'JKAEXK40ABN000101', description: 'Kawasaki Ninja 400 ABS 2026', color: 'Verde', price: 50000 };
const approved: SimulatedPayment = { method: 'cash', reference: 'EFE-1', approved: true, message: 'OK' };
const seller = SellerRef.create('0196f0a0-0000-7000-8000-0000000000ee', 'Ana Rojas');

const newCustomer = () => Customer.registerCustomer('Carlos Méndez', DocumentId.create('7654321'), '76543210', Email.create('carlos@mail.com'), null, now);
const newQuotation = (customer: Customer, discount: Discount = new NoDiscount(), items: QuotationItemDraft[] = []) =>
  Quotation.create('COT-000001', customer, seller, null, unit, true, items, discount, now, 7);

function activeReservation(customer = newCustomer()) {
  const quotation = newQuotation(customer);
  quotation.accept(now);
  const reservation = Reservation.request(quotation, now);
  reservation.activate(now, 48 * 3_600_000);
  return { customer, quotation, reservation };
}

const types = (aggregate: AggregateRoot) => (aggregate.domainEvents as SalesDomainEvent[]).map((e) => e.type);

function codeOf(action: () => void): string {
  try {
    action();
  } catch (error) {
    if (error instanceof DomainException) {
      return error.code;
    }
    throw error;
  }
  throw new Error('Expected a DomainException');
}

describe('sales process', () => {
  it('the quotation total includes extra items and the discount strategy', () => {
    const items = [
      { description: 'Casco', quantity: 1, unitPrice: 800 },
      { description: 'Guantes', quantity: 2, unitPrice: 100 },
    ];
    const quotation = newQuotation(newCustomer(), new PercentageDiscount(10), items);

    expect(quotation.subtotal).toBe(51000);
    expect(quotation.discountAmount).toBe(5100);
    expect(quotation.total).toBe(45900);
    expect(quotation.validUntil).toEqual(hours(7 * 24));
  });

  it('an amount discount cannot exceed the subtotal', () => {
    expect(codeOf(() => newQuotation(newCustomer(), new AmountDiscount(60000)))).toBe('quotation.invalid_discount');
  });

  it('a unit that is not available cannot be quoted', () => {
    expect(codeOf(() => Quotation.create('COT-1', newCustomer(), seller, null, unit, false, [], new NoDiscount(), now, 7))).toBe(
      'quotation.unit_not_available',
    );
  });

  it('an accepted quotation cannot be changed', () => {
    const quotation = newQuotation(newCustomer());
    quotation.accept(now);

    expect(codeOf(() => quotation.reject(now))).toBe('quotation.closed');
    expect(types(quotation)).toContain('QuotationAccepted');
  });

  it('a quotation past its validity expires and cannot be accepted', () => {
    const quotation = newQuotation(newCustomer());
    const later = hours(8 * 24);

    expect(codeOf(() => quotation.accept(later))).toBe('quotation.expired');
    expect(quotation.expireIfDue(later)).toBe(true);
    expect(quotation.status).toBe('expired');
  });

  it('a reservation expires after its window without a sale', () => {
    const { reservation } = activeReservation();

    expect(reservation.expireIfDue(hours(47))).toBe(false);
    expect(reservation.expireIfDue(hours(48))).toBe(true);
    expect(reservation.status).toBe('expired');
    expect(types(reservation)).toContain('ReservationExpired');
  });

  it('confirming a sale converts the reservation and asks to mark the unit as sold', () => {
    const { customer, quotation, reservation } = activeReservation();

    const sale = Sale.confirm('VTA-000001', reservation, customer, quotation, approved, hours(1));

    expect(reservation.status).toBe('converted');
    expect(sale.status).toBe('confirmed');
    expect(sale.total).toBe(quotation.total);
    expect(types(sale)).toEqual(['PaymentSimulated', 'SaleConfirmed']);
  });

  it('a prospect must become a customer before the sale', () => {
    const prospect = Customer.registerProspect('Marco Ruiz', '70011122', null, 'Ninja 400', now);
    const { quotation, reservation } = activeReservation(prospect);

    expect(codeOf(() => Sale.confirm('VTA-1', reservation, prospect, quotation, approved, now))).toBe('sale.customer_is_prospect');
    expect(reservation.status).toBe('active');
  });

  it('a rejected payment keeps the reservation active', () => {
    const { customer, quotation, reservation } = activeReservation();
    const rejected: SimulatedPayment = { method: 'card', reference: '****0000', approved: false, message: 'La tarjeta fue rechazada (simulado).' };

    expect(codeOf(() => Sale.confirm('VTA-1', reservation, customer, quotation, rejected, now))).toBe('sale.payment_rejected');
    expect(reservation.status).toBe('active');
  });

  it('the motorcycle is delivered only after the unit is confirmed as sold', () => {
    const { customer, quotation, reservation } = activeReservation();
    const sale = Sale.confirm('VTA-1', reservation, customer, quotation, approved, now);

    expect(codeOf(() => sale.deliver(null, now))).toBe('sale.unit_not_confirmed');
    sale.registerUnitSold(now);
    sale.deliver('Entregada con casco', now);

    expect(sale.status).toBe('delivered');
    expect(types(sale)).toContain('MotorcycleDelivered');
  });

  it('a sale is cancelled only with a reason and before delivery', () => {
    const { customer, quotation, reservation } = activeReservation();
    const sale = Sale.confirm('VTA-1', reservation, customer, quotation, approved, now);

    expect(codeOf(() => sale.cancel(' ', now))).toBe('sale.cancel_reason_required');
    sale.cancel('El cliente desistió', now);

    expect(sale.status).toBe('cancelled');
    expect(types(sale)).toContain('SaleCancelled');
  });

  it('a prospect becomes a customer with a document', () => {
    const prospect = Customer.registerProspect('Marco Ruiz', '70011122', null, 'Ninja 400', now);
    prospect.convertToCustomer(DocumentId.create('1234567-1A'), now);

    expect(prospect.type).toBe('customer');
    expect(codeOf(() => prospect.convertToCustomer(DocumentId.create('9999999'), now))).toBe('customer.already_customer');
  });

  it('a rejected reservation reopens its quotation', () => {
    const customer = newCustomer();
    const quotation = newQuotation(customer);
    quotation.accept(now);
    const reservation = Reservation.request(quotation, now);
    quotation.attachReservation(reservation.id);

    reservation.reject('La unidad no está disponible.', now);
    quotation.reopenAfterReservationRejected(reservation.id, now);

    expect(reservation.status).toBe('rejected');
    expect(quotation.status).toBe('created');
    expect(codeOf(() => reservation.cancel(null, now))).toBe('reservation.invalid_transition');
  });
});
