import { describe, expect, it } from 'vitest';
import { Customer, DocumentId } from './customers.js';
import type { SalesDomainEvent } from './events.js';
import { Opportunity, type OpportunityProfile } from './opportunities.js';
import { NoDiscount, Quotation } from './quotations.js';
import { Reservation } from './reservations.js';
import { Sale } from './sales.js';
import { Seller, SellerRef } from './sellers.js';
import { DomainException, type AggregateRoot } from './shared/domain.js';

const now = new Date('2026-11-23T12:00:00Z');
const later = (minutes: number) => new Date(now.getTime() + minutes * 60_000);
const ana = SellerRef.create('0196f0a0-0000-7000-8000-0000000000e1', 'Ana Rojas');
const diego = SellerRef.create('0196f0a0-0000-7000-8000-0000000000e2', 'Diego Salazar');
const adminId = '0196f0a0-0000-7000-8000-0000000000ad';
const profile: OpportunityProfile = { source: 'whatsapp', interest: 'Ninja 400', budget: 50000, paymentPreference: 'cash' };
const unit = { unitId: '0196f0a0-0000-7000-8000-0000000000aa', identifier: 'JKAEXK40ABN000101', description: 'Kawasaki Ninja 400', color: 'Verde', price: 50000 };

const customer = () => Customer.registerCustomer('Carlos Méndez', DocumentId.create('7654321'), '76543210', null, null, now);
const open = (c = customer(), seller = ana, openedBy = ana.id) => Opportunity.open('OPO-000001', c, seller, profile, openedBy, now);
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

describe('opportunities', () => {
  it('a new opportunity starts in the new stage with its seller', () => {
    const opportunity = open();
    expect(opportunity.stage).toBe('new');
    expect(opportunity.seller.id).toBe(ana.id);
    expect(types(opportunity)).toContain('OpportunityOpened');
  });

  it('an opportunity needs to know what the customer wants', () => {
    expect(codeOf(() => Opportunity.open('OPO-1', customer(), ana, { ...profile, interest: ' ' }, ana.id, now))).toBe(
      'opportunity.interest_required',
    );
  });

  it('logging a contact moves a new opportunity to contacted and a test drive to its stage', () => {
    const opportunity = open();
    opportunity.logActivity('call', 'Llamada inicial', null, ana, now);
    expect(opportunity.stage).toBe('contacted');

    opportunity.logActivity('test_drive', 'Prueba de manejo', null, ana, now);
    expect(opportunity.stage).toBe('test_drive');
    expect(opportunity.firstActivityAt).toEqual(now);
  });

  it('an activity cannot be dated in the future', () => {
    expect(codeOf(() => open().logActivity('note', 'Nota', later(10), ana, now))).toBe('opportunity.activity_in_future');
  });

  it('negotiation requires a quotation and quoted is not chosen by hand', () => {
    const opportunity = open();
    expect(codeOf(() => opportunity.moveTo('negotiation', now))).toBe('opportunity.quotation_required');
    expect(codeOf(() => opportunity.moveTo('quoted', now))).toBe('opportunity.stage_not_manual');

    opportunity.recordQuotation(now);
    opportunity.moveTo('negotiation', now);
    expect(opportunity.stage).toBe('negotiation');
    expect(codeOf(() => opportunity.moveTo('qualified', now))).toBe('opportunity.already_quoted');
  });

  it('a quotation from an opportunity inherits its seller and must be for the same customer', () => {
    const owner = customer();
    const opportunity = open(owner, diego);
    const quotation = Quotation.create('COT-1', owner, ana, opportunity, unit, true, [], new NoDiscount(), now, 7);
    expect(quotation.seller.id).toBe(diego.id);
    expect(quotation.opportunityId).toBe(opportunity.id);

    expect(codeOf(() => Quotation.create('COT-2', customer(), ana, opportunity, unit, true, [], new NoDiscount(), now, 7))).toBe(
      'quotation.opportunity_invalid',
    );
  });

  it('a confirmed sale wins the opportunity and a cancelled one reopens it in negotiation', () => {
    const owner = customer();
    const opportunity = open(owner);
    const quotation = Quotation.create('COT-1', owner, ana, opportunity, unit, true, [], new NoDiscount(), now, 7);
    opportunity.recordQuotation(now);
    quotation.accept(now);
    const reservation = Reservation.request(quotation, now);
    reservation.activate(now, 48 * 3_600_000);
    const sale = Sale.confirm('VTA-1', reservation, owner, quotation, { method: 'cash', reference: 'EFE', approved: true, message: 'OK' }, now);
    expect(sale.seller.id).toBe(ana.id);
    expect(sale.opportunityId).toBe(opportunity.id);

    opportunity.markWon(sale.id, now);
    expect(opportunity.stage).toBe('won');
    opportunity.reopenAfterSaleCancelled(sale.id, now);
    expect(opportunity.stage).toBe('negotiation');
  });

  it('an opportunity is lost only with a reason', () => {
    const opportunity = open();
    expect(codeOf(() => opportunity.markLost(' ', now))).toBe('opportunity.lost_reason_required');
    opportunity.markLost('Compró en otra concesionaria', now, 'bought_competitor');
    expect(opportunity.stage).toBe('lost');
    expect(opportunity.lostReasonCode).toBe('bought_competitor');
    expect(codeOf(() => opportunity.logActivity('call', 'Otra', null, ana, now))).toBe('opportunity.closed');
  });

  it('reassigning the seller raises an event only when it changes', () => {
    const opportunity = open(customer(), ana, adminId);
    opportunity.clearDomainEvents();

    opportunity.reassignSeller(ana, adminId, now);
    expect(types(opportunity)).toEqual([]);

    opportunity.reassignSeller(diego, adminId, now);
    expect(types(opportunity)).toEqual(['OpportunitySellerReassigned']);
  });

  it('an inactive seller cannot receive work', () => {
    const seller = Seller.register(diego.id, diego.name, now);
    seller.deactivate(now);
    expect(codeOf(() => seller.toRef())).toBe('seller.inactive');
  });

  it('a due follow-up is reminded once', () => {
    const opportunity = open();
    opportunity.scheduleNextAction(later(30), 'Llamar para cerrar', now);
    expect(opportunity.remindFollowUpIfDue(later(10))).toBe(false);
    expect(opportunity.remindFollowUpIfDue(later(31))).toBe(true);
    expect(opportunity.remindFollowUpIfDue(later(40))).toBe(false);
  });
});
