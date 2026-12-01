import { Discount, Quotation, type DiscountType, type QuotationItemDraft } from '../domain/quotations.js';
import { SalesErrors } from './customers.js';
import type {
  Actor,
  CustomerRepository,
  MotorcycleCatalog,
  OpportunityRepository,
  QuotationRepository,
  SalesSettings,
  SellerRepository,
} from './ports.js';
import { SellerResolver } from './sellers.js';
import { NotFoundError, Validator, isBlank, type Clock, type UnitOfWork } from './shared/application.js';

export interface CreateQuotationInput {
  customerId: string | null;
  unitId: string | null;
  items: QuotationItemDraft[];
  discountType: DiscountType;
  discountValue: number;
  opportunityId: string | null;
  sellerId: string | null;
}

/** Casos de uso de cotizaciones. */
export class QuotationService {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly quotations: QuotationRepository,
    private readonly opportunities: OpportunityRepository,
    private readonly sellers: SellerRepository,
    private readonly catalog: MotorcycleCatalog,
    private readonly unitOfWork: UnitOfWork,
    private readonly settings: SalesSettings,
    private readonly clock: Clock,
  ) {}

  async create(actor: Actor, input: CreateQuotationInput): Promise<string> {
    const validator = new Validator()
      .check(input.customerId !== null, 'customerId', 'Indica el cliente.')
      .check(input.unitId !== null, 'unitId', 'Indica la unidad a cotizar.');
    input.items.forEach((item, index) => {
      validator
        .check(!isBlank(item.description) && item.description.length <= 120, `items[${index}].description`, 'Cada ítem necesita una descripción.')
        .check(item.quantity > 0, `items[${index}].quantity`, 'La cantidad debe ser mayor a cero.')
        .check(item.unitPrice >= 0, `items[${index}].unitPrice`, 'El precio no puede ser negativo.');
    });
    validator.throwIfInvalid();

    // La consulta a Motorcycle va antes de abrir la transacción: es una llamada HTTP.
    const unit = await this.catalog.getUnit(input.unitId!, actor);

    return this.unitOfWork.run(async () => {
      const customer = await this.customers.get(input.customerId!);
      if (!customer) {
        throw SalesErrors.customerNotFound();
      }
      if (!unit) {
        throw new NotFoundError('motorcycle.not_found', 'La unidad no existe en el catálogo.');
      }
      const opportunity = input.opportunityId ? await this.opportunities.get(input.opportunityId) : null;
      if (input.opportunityId && !opportunity) {
        throw SalesErrors.opportunityNotFound();
      }
      const resolver = new SellerResolver(this.sellers, actor, this.clock);
      if (opportunity) {
        resolver.ensureCanManage(opportunity.seller.id);
      }
      const seller = opportunity?.seller ?? (await resolver.resolve(input.sellerId));

      const quotation = Quotation.create(
        await this.quotations.nextNumber(),
        customer,
        seller,
        opportunity,
        { unitId: unit.id, identifier: unit.identifier, description: unit.description, color: unit.color, price: unit.price },
        unit.status === 'available',
        input.items,
        Discount.from(input.discountType, input.discountValue),
        this.clock.now(),
        this.settings.quotationValidityDays,
      );
      this.quotations.add(quotation);
      return quotation.id;
    });
  }

  async send(actor: Actor, quotationId: string): Promise<void> {
    await this.change(actor, quotationId, (q) => q.send(this.clock.now()));
  }

  async accept(actor: Actor, quotationId: string): Promise<void> {
    await this.change(actor, quotationId, (q) => q.accept(this.clock.now()));
  }

  async reject(actor: Actor, quotationId: string): Promise<void> {
    await this.change(actor, quotationId, (q) => q.reject(this.clock.now()));
  }

  async expireDue(): Promise<number> {
    return this.unitOfWork.run(async () => {
      const due = await this.quotations.listOpenPastValidity(this.clock.now());
      return due.filter((q) => q.expireIfDue(this.clock.now())).length;
    });
  }

  private async change(actor: Actor, quotationId: string, action: (q: Quotation) => void): Promise<void> {
    await this.unitOfWork.run(async () => {
      const quotation = await this.quotations.get(quotationId);
      if (!quotation) {
        throw SalesErrors.quotationNotFound();
      }
      new SellerResolver(this.sellers, actor, this.clock).ensureCanManage(quotation.seller.id);
      action(quotation);
    });
  }
}
