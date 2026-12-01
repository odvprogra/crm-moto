import { Opportunity, type ActivityType, type LostReasonCode, type OpportunityProfile, type OpportunityStage } from '../domain/opportunities.js';
import { SalesErrors } from './customers.js';
import type { Actor, CustomerRepository, OpportunityRepository, SellerRepository } from './ports.js';
import { SellerResolver } from './sellers.js';
import { Validator, isBlank, type Clock, type UnitOfWork } from './shared/application.js';

function validateProfile(profile: OpportunityProfile): Validator {
  return new Validator()
    .check(!isBlank(profile.interest) && profile.interest.length <= 200, 'profile.interest', 'Indica qué moto le interesa al cliente (máximo 200 caracteres).')
    .check(profile.budget === null || profile.budget >= 0, 'profile.budget', 'El presupuesto no puede ser negativo.');
}

/** Casos de uso del proceso previo a la venta (R31–R35). */
export class OpportunityService {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly opportunities: OpportunityRepository,
    private readonly sellers: SellerRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  private resolver(actor: Actor): SellerResolver {
    return new SellerResolver(this.sellers, actor, this.clock);
  }

  async open(actor: Actor, customerId: string | null, sellerId: string | null, profile: OpportunityProfile): Promise<string> {
    const validator = validateProfile(profile).check(customerId !== null, 'customerId', 'Indica el cliente.');
    validator.throwIfInvalid();
    return this.unitOfWork.run(async () => {
      const customer = await this.customers.get(customerId!);
      if (!customer) {
        throw SalesErrors.customerNotFound();
      }
      const sellers = this.resolver(actor);
      const seller = await sellers.resolve(sellerId);
      const opportunity = Opportunity.open(await this.opportunities.nextNumber(), customer, seller, profile, sellers.currentUserId, this.clock.now());
      this.opportunities.add(opportunity);
      return opportunity.id;
    });
  }

  async update(actor: Actor, opportunityId: string, profile: OpportunityProfile): Promise<void> {
    validateProfile(profile).throwIfInvalid();
    await this.change(actor, opportunityId, (o) => o.updateProfile(profile, this.clock.now()));
  }

  async move(actor: Actor, opportunityId: string, stage: OpportunityStage): Promise<void> {
    await this.change(actor, opportunityId, (o) => o.moveTo(stage, this.clock.now()));
  }

  async logActivity(actor: Actor, opportunityId: string, type: ActivityType, notes: string | null, occurredAt: Date | null): Promise<void> {
    new Validator().check(!isBlank(notes) && notes!.length <= 500, 'notes', 'Describe la actividad (máximo 500 caracteres).').throwIfInvalid();
    await this.change(actor, opportunityId, (o, sellers) => o.logActivity(type, notes!, occurredAt, sellers.currentUser, this.clock.now()));
  }

  async reassign(actor: Actor, opportunityId: string, sellerId: string | null): Promise<void> {
    new Validator().check(sellerId !== null, 'sellerId', 'Indica el vendedor.').throwIfInvalid();
    await this.unitOfWork.run(async () => {
      const opportunity = await this.opportunities.get(opportunityId);
      if (!opportunity) {
        throw SalesErrors.opportunityNotFound();
      }
      const sellers = this.resolver(actor);
      opportunity.reassignSeller(await sellers.resolve(sellerId), sellers.currentUserId, this.clock.now());
    });
  }

  async lose(actor: Actor, opportunityId: string, reason: string, reasonCode: LostReasonCode = 'other'): Promise<void> {
    new Validator()
      .check(!isBlank(reason) && reason.length <= 300, 'reason', 'Indica por qué se perdió la oportunidad (máximo 300 caracteres).')
      .throwIfInvalid();
    await this.change(actor, opportunityId, (o) => o.markLost(reason, this.clock.now(), reasonCode));
  }

  /** Recordatorios de la próxima acción vencida (todavía sin endpoint ni trabajo programado). */
  async dispatchDueFollowUps(): Promise<number> {
    return this.unitOfWork.run(async () => {
      const due = await this.opportunities.listDueFollowUps(this.clock.now());
      return due.filter((o) => o.remindFollowUpIfDue(this.clock.now())).length;
    });
  }

  private async change(actor: Actor, opportunityId: string, action: (o: Opportunity, sellers: SellerResolver) => void): Promise<void> {
    await this.unitOfWork.run(async () => {
      const opportunity = await this.opportunities.get(opportunityId);
      if (!opportunity) {
        throw SalesErrors.opportunityNotFound();
      }
      const sellers = this.resolver(actor);
      sellers.ensureCanManage(opportunity.seller.id);
      action(opportunity, sellers);
    });
  }
}
