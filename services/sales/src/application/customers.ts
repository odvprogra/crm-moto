import { Customer, DocumentId, Email } from '../domain/customers.js';
import type { CustomerRepository } from './ports.js';
import { ConflictError, NotFoundError, Validator, isBlank, type Clock, type UnitOfWork } from './shared/application.js';

export const SalesErrors = {
  customerNotFound: () => new NotFoundError('customer.not_found', 'El cliente no existe.'),
  quotationNotFound: () => new NotFoundError('quotation.not_found', 'La cotización no existe.'),
  reservationNotFound: () => new NotFoundError('reservation.not_found', 'La reserva no existe.'),
  saleNotFound: () => new NotFoundError('sale.not_found', 'La venta no existe.'),
  opportunityNotFound: () => new NotFoundError('opportunity.not_found', 'La oportunidad no existe.'),
};

export interface ContactInput {
  fullName: string | null;
  phone: string | null;
  email: string | null;
  interest: string | null;
}

const maxLength = (value: string | null, limit: number) => value === null || value.length <= limit;

function validateContact(validator: Validator, input: ContactInput): Validator {
  return validator
    .check(!isBlank(input.fullName) && maxLength(input.fullName, 120), 'fullName', 'El nombre completo es obligatorio (máximo 120 caracteres).')
    .check(!isBlank(input.phone), 'phone', 'El teléfono es obligatorio.')
    .check(maxLength(input.interest, 300), 'interest', 'El interés admite hasta 300 caracteres.');
}

/** Casos de uso de clientes y prospectos. */
export class CustomerService {
  constructor(
    private readonly customers: CustomerRepository,
    private readonly unitOfWork: UnitOfWork,
    private readonly clock: Clock,
  ) {}

  async registerProspect(input: ContactInput): Promise<string> {
    validateContact(new Validator(), input).throwIfInvalid();
    return this.unitOfWork.run(async () => {
      const customer = Customer.registerProspect(input.fullName!, input.phone!, Email.createOptional(input.email), input.interest, this.clock.now());
      this.customers.add(customer);
      return customer.id;
    });
  }

  async registerCustomer(input: ContactInput & { documentId: string | null }): Promise<string> {
    const validator = new Validator();
    validator
      .check(!isBlank(input.fullName) && maxLength(input.fullName, 120), 'fullName', 'El nombre completo es obligatorio (máximo 120 caracteres).')
      .check(!isBlank(input.documentId), 'documentId', 'El documento (CI o NIT) es obligatorio.')
      .check(!isBlank(input.phone), 'phone', 'El teléfono es obligatorio.')
      .check(maxLength(input.interest, 300), 'interest', 'El interés admite hasta 300 caracteres.')
      .throwIfInvalid();
    return this.unitOfWork.run(async () => {
      const documentId = await this.uniqueDocument(input.documentId);
      const customer = Customer.registerCustomer(
        input.fullName!,
        documentId,
        input.phone!,
        Email.createOptional(input.email),
        input.interest,
        this.clock.now(),
      );
      this.customers.add(customer);
      return customer.id;
    });
  }

  async convertProspect(customerId: string, documentId: string | null): Promise<void> {
    await this.unitOfWork.run(async () => {
      const customer = await this.customers.get(customerId);
      if (!customer) {
        throw SalesErrors.customerNotFound();
      }
      customer.convertToCustomer(await this.uniqueDocument(documentId), this.clock.now());
    });
  }

  async updateContact(customerId: string, input: ContactInput): Promise<void> {
    validateContact(new Validator(), input).throwIfInvalid();
    await this.unitOfWork.run(async () => {
      const customer = await this.customers.get(customerId);
      if (!customer) {
        throw SalesErrors.customerNotFound();
      }
      customer.updateContact(input.fullName!, input.phone!, Email.createOptional(input.email), input.interest, this.clock.now());
    });
  }

  private async uniqueDocument(value: string | null): Promise<DocumentId> {
    const documentId = DocumentId.create(value);
    if (await this.customers.documentExists(documentId)) {
      throw new ConflictError('customer.document_taken', 'Ya existe un cliente con ese documento.');
    }
    return documentId;
  }
}
