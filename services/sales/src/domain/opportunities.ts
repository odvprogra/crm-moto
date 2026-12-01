import type { Customer } from './customers.js';
import type { SellerRef } from './sellers.js';
import { AggregateRoot, DomainException, Entity, Guard, roundMoney, type DomainEvent } from './shared/domain.js';

export const OPPORTUNITY_STAGES = ['new', 'contacted', 'qualified', 'test_drive', 'quoted', 'negotiation', 'won', 'lost'] as const;
export type OpportunityStage = (typeof OPPORTUNITY_STAGES)[number];

export const LEAD_SOURCES = ['walk_in', 'phone', 'whatsapp', 'social_media', 'website', 'referral', 'event', 'other'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const PAYMENT_PREFERENCES = ['undecided', 'cash', 'financing'] as const;
export type PaymentPreference = (typeof PAYMENT_PREFERENCES)[number];

export const ACTIVITY_TYPES = ['call', 'whatsapp', 'email', 'visit', 'test_drive', 'note'] as const;
export type ActivityType = (typeof ACTIVITY_TYPES)[number];

export const LOST_REASON_CODES = ['price', 'financing_rejected', 'bought_competitor', 'no_response', 'no_stock', 'other'] as const;
export type LostReasonCode = (typeof LOST_REASON_CODES)[number];

/** Orden de las etapas en el embudo (las comparaciones "antes de" / "después de"). */
const order = (stage: OpportunityStage) => OPPORTUNITY_STAGES.indexOf(stage);

export interface OpportunityProfile {
  source: LeadSource;
  interest: string;
  budget: number | null;
  paymentPreference: PaymentPreference;
}

const CLOCK_TOLERANCE_MS = 5 * 60 * 1000;

export type OpportunityDomainEvent =
  | (DomainEvent & {
      type: 'OpportunityOpened';
      opportunityId: string;
      number: string;
      customerId: string;
      customerName: string;
      seller: SellerRef;
      openedById: string;
    })
  | (DomainEvent & { type: 'OpportunityStageChanged'; opportunityId: string; from: OpportunityStage; to: OpportunityStage })
  | (DomainEvent & { type: 'OpportunityActivityLogged'; opportunityId: string; activityId: string; activityType: ActivityType })
  | (DomainEvent & {
      type: 'OpportunitySellerReassigned';
      opportunityId: string;
      number: string;
      customerName: string;
      previous: SellerRef;
      seller: SellerRef;
      reassignedById: string;
    })
  | (DomainEvent & { type: 'OpportunityWon'; opportunityId: string; saleId: string })
  | (DomainEvent & { type: 'OpportunityLost'; opportunityId: string; reason: string; reasonCode: LostReasonCode })
  | (DomainEvent & { type: 'OpportunityNextActionScheduled'; opportunityId: string; dueAt: Date; note: string })
  | (DomainEvent & {
      type: 'OpportunityFollowUpDue';
      opportunityId: string;
      number: string;
      customerId: string;
      customerName: string;
      note: string;
      dueAt: Date;
      seller: SellerRef;
    });

export class OpportunityActivity extends Entity {
  opportunityId = '';
  type: ActivityType = 'note';
  notes = '';
  occurredAt = new Date(0);
  authorId = '';
  authorName = '';
  createdAt = new Date(0);

  static create(opportunityId: string, type: ActivityType, notes: string, occurredAt: Date, author: SellerRef, now: Date) {
    const activity = new OpportunityActivity();
    activity.opportunityId = opportunityId;
    activity.type = type;
    activity.notes = notes;
    activity.occurredAt = occurredAt;
    activity.authorId = author.id;
    activity.authorName = author.name;
    activity.createdAt = now;
    return activity;
  }
}

/** Proceso previo a la venta: etapas del embudo, bitácora y vendedor a cargo (R31–R35). */
export class Opportunity extends AggregateRoot {
  number = '';
  customerId = '';
  customerName = '';
  seller!: SellerRef;
  source: LeadSource = 'walk_in';
  interest = '';
  budget: number | null = null;
  paymentPreference: PaymentPreference = 'undecided';
  stage: OpportunityStage = 'new';
  quotedAt: Date | null = null;
  firstActivityAt: Date | null = null;
  nextActionAt: Date | null = null;
  nextActionNote: string | null = null;
  nextActionRemindedAt: Date | null = null;
  saleId: string | null = null;
  lostReasonCode: LostReasonCode | null = null;
  lostReason: string | null = null;
  createdAt = new Date(0);
  updatedAt = new Date(0);
  closedAt: Date | null = null;
  activities: OpportunityActivity[] = [];

  get isOpen(): boolean {
    return this.stage !== 'won' && this.stage !== 'lost';
  }

  static open(number: string, customer: Customer, seller: SellerRef, profile: OpportunityProfile, openedById: string, now: Date) {
    const opportunity = new Opportunity();
    opportunity.number = number;
    opportunity.customerId = customer.id;
    opportunity.customerName = customer.fullName;
    opportunity.seller = seller;
    opportunity.stage = 'new';
    opportunity.createdAt = now;
    opportunity.applyProfile(profile, now);
    opportunity.emit({
      type: 'OpportunityOpened',
      occurredAt: now,
      opportunityId: opportunity.id,
      number,
      customerId: customer.id,
      customerName: customer.fullName,
      seller,
      openedById,
    });
    return opportunity;
  }

  updateProfile(profile: OpportunityProfile, now: Date): void {
    this.ensureOpen();
    this.applyProfile(profile, now);
  }

  moveTo(stage: OpportunityStage, now: Date): void {
    this.ensureOpen();
    if (stage === 'quoted' || stage === 'won' || stage === 'lost') {
      throw new DomainException(
        'opportunity.stage_not_manual',
        'Esa etapa no se elige a mano: se cotiza creando una cotización, se gana confirmando la venta y se pierde indicando el motivo.',
      );
    }
    if (stage === 'negotiation' && this.quotedAt === null) {
      throw new DomainException('opportunity.quotation_required', 'Crea al menos una cotización antes de pasar a negociación.');
    }
    if (this.quotedAt !== null && order(stage) < order('quoted')) {
      throw new DomainException('opportunity.already_quoted', 'La oportunidad ya fue cotizada; solo puede pasar a negociación.');
    }
    this.changeStage(stage, now);
  }

  logActivity(
    type: ActivityType,
    notes: string,
    occurredAt: Date | null,
    author: SellerRef,
    now: Date,
    completeNextAction = false,
  ): OpportunityActivity {
    this.ensureOpen();
    const when = occurredAt ?? now;
    if (when.getTime() > now.getTime() + CLOCK_TOLERANCE_MS) {
      throw new DomainException('opportunity.activity_in_future', 'La actividad no puede tener una fecha futura.');
    }

    const activity = OpportunityActivity.create(
      this.id,
      type,
      Guard.required(notes, 'opportunity.activity_notes_required', 'Describe la actividad.'),
      when,
      author,
      now,
    );
    this.activities.push(activity);
    this.firstActivityAt ??= when;
    if (completeNextAction) {
      this.clearNextActionFields();
    }
    this.updatedAt = now;
    this.emit({ type: 'OpportunityActivityLogged', occurredAt: now, opportunityId: this.id, activityId: activity.id, activityType: type });

    if (type === 'test_drive' && order(this.stage) < order('test_drive')) {
      this.changeStage('test_drive', now);
    } else if (type !== 'note' && this.stage === 'new') {
      this.changeStage('contacted', now);
    }
    return activity;
  }

  scheduleNextAction(dueAt: Date, note: string, now: Date): void {
    this.ensureOpen();
    if (dueAt.getTime() < now.getTime() - CLOCK_TOLERANCE_MS) {
      throw new DomainException('opportunity.next_action_in_past', 'La próxima acción no puede programarse en el pasado.');
    }
    this.nextActionAt = dueAt;
    this.nextActionNote = Guard.required(note, 'opportunity.next_action_note_required', 'Describe cuál es el siguiente paso.');
    this.nextActionRemindedAt = null;
    this.updatedAt = now;
    this.emit({ type: 'OpportunityNextActionScheduled', occurredAt: now, opportunityId: this.id, dueAt, note: this.nextActionNote });
  }

  clearNextAction(now: Date): void {
    this.ensureOpen();
    this.clearNextActionFields();
    this.updatedAt = now;
  }

  remindFollowUpIfDue(now: Date): boolean {
    const due = this.nextActionAt;
    if (!this.isOpen || due === null || due.getTime() > now.getTime() || this.nextActionRemindedAt !== null) {
      return false;
    }
    this.nextActionRemindedAt = now;
    this.emit({
      type: 'OpportunityFollowUpDue',
      occurredAt: now,
      opportunityId: this.id,
      number: this.number,
      customerId: this.customerId,
      customerName: this.customerName,
      note: this.nextActionNote ?? '',
      dueAt: due,
      seller: this.seller,
    });
    return true;
  }

  recordQuotation(now: Date): void {
    this.ensureOpen();
    this.quotedAt ??= now;
    if (order(this.stage) < order('quoted')) {
      this.changeStage('quoted', now);
    }
  }

  reassignSeller(seller: SellerRef, reassignedById: string, now: Date): void {
    this.ensureOpen();
    if (this.seller.id === seller.id) {
      return;
    }
    const previous = this.seller;
    this.seller = seller;
    this.updatedAt = now;
    this.emit({
      type: 'OpportunitySellerReassigned',
      occurredAt: now,
      opportunityId: this.id,
      number: this.number,
      customerName: this.customerName,
      previous,
      seller,
      reassignedById,
    });
  }

  markWon(saleId: string, now: Date): void {
    if (this.stage === 'won' && this.saleId === saleId) {
      return;
    }
    this.ensureOpen();
    const from = this.stage;
    this.stage = 'won';
    this.saleId = saleId;
    this.lostReasonCode = null;
    this.lostReason = null;
    this.clearNextActionFields();
    this.closedAt = now;
    this.updatedAt = now;
    this.emit({ type: 'OpportunityStageChanged', occurredAt: now, opportunityId: this.id, from, to: 'won' });
    this.emit({ type: 'OpportunityWon', occurredAt: now, opportunityId: this.id, saleId });
  }

  reopenAfterSaleCancelled(saleId: string, now: Date): void {
    if (this.stage !== 'won' || this.saleId !== saleId) {
      return;
    }
    this.saleId = null;
    this.closedAt = null;
    this.changeStage('negotiation', now);
  }

  markLost(reason: string, now: Date, reasonCode: LostReasonCode = 'other'): void {
    this.ensureOpen();
    this.lostReasonCode = reasonCode;
    this.lostReason = Guard.required(reason, 'opportunity.lost_reason_required', 'Indica por qué se perdió la oportunidad.');
    this.clearNextActionFields();
    this.closedAt = now;
    this.changeStage('lost', now);
    this.emit({ type: 'OpportunityLost', occurredAt: now, opportunityId: this.id, reason: this.lostReason, reasonCode });
  }

  private applyProfile(profile: OpportunityProfile, now: Date): void {
    if (profile.budget !== null && profile.budget < 0) {
      throw new DomainException('opportunity.invalid_budget', 'El presupuesto no puede ser negativo.');
    }
    this.source = profile.source;
    this.interest = Guard.required(profile.interest, 'opportunity.interest_required', 'Indica qué moto le interesa al cliente.');
    this.budget = profile.budget === null ? null : roundMoney(profile.budget);
    this.paymentPreference = profile.paymentPreference;
    this.updatedAt = now;
  }

  private clearNextActionFields(): void {
    this.nextActionAt = null;
    this.nextActionNote = null;
    this.nextActionRemindedAt = null;
  }

  private changeStage(stage: OpportunityStage, now: Date): void {
    if (this.stage === stage) {
      return;
    }
    const from = this.stage;
    this.stage = stage;
    this.updatedAt = now;
    this.emit({ type: 'OpportunityStageChanged', occurredAt: now, opportunityId: this.id, from, to: stage });
  }

  private ensureOpen(): void {
    if (!this.isOpen) {
      throw new DomainException('opportunity.closed', 'La oportunidad ya se ganó o se perdió; no se puede modificar.');
    }
  }

  private emit(event: OpportunityDomainEvent): void {
    this.raise(event);
  }
}
