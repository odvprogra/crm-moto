import { AggregateRoot, DomainException, Guard, type DomainEvent } from './shared/domain.js';

export type CustomerType = 'prospect' | 'customer';

export class Email {
  private constructor(readonly value: string) {}

  static createOptional(value: string | null | undefined): Email | null {
    return value === null || value === undefined || value.trim() === '' ? null : Email.create(value);
  }

  static create(value: string): Email {
    const normalized = value.trim().toLowerCase();
    if (normalized.length > 160 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(normalized)) {
      throw new DomainException('customer.invalid_email', 'El correo electrónico no es válido.');
    }
    return new Email(normalized);
  }
}

export class DocumentId {
  private constructor(readonly value: string) {}

  static create(value: string | null | undefined): DocumentId {
    const normalized = (value ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9-]{5,20}$/.test(normalized)) {
      throw new DomainException('customer.invalid_document', 'El documento (CI o NIT) debe tener entre 5 y 20 caracteres.');
    }
    return new DocumentId(normalized);
  }
}

export type CustomerDomainEvent =
  | (DomainEvent & { type: 'ProspectRegistered'; customerId: string; fullName: string; phone: string; email: string | null })
  | (DomainEvent & {
      type: 'CustomerRegistered';
      customerId: string;
      fullName: string;
      documentId: string;
      phone: string;
      email: string | null;
    })
  | (DomainEvent & { type: 'CustomerContactUpdated'; customerId: string; fullName: string; phone: string; email: string | null });

/** Prospecto o cliente. Para venderle, un prospecto pasa a cliente con su CI o NIT (R7). */
export class Customer extends AggregateRoot {
  type: CustomerType = 'prospect';
  fullName = '';
  documentId: DocumentId | null = null;
  phone = '';
  email: Email | null = null;
  interest: string | null = null;
  createdAt = new Date(0);
  updatedAt = new Date(0);

  static registerProspect(fullName: string, phone: string, email: Email | null, interest: string | null, now: Date): Customer {
    const customer = Customer.create('prospect', fullName, phone, email, interest, now);
    customer.emit({
      type: 'ProspectRegistered',
      occurredAt: now,
      customerId: customer.id,
      fullName: customer.fullName,
      phone: customer.phone,
      email: email?.value ?? null,
    });
    return customer;
  }

  static registerCustomer(
    fullName: string,
    documentId: DocumentId,
    phone: string,
    email: Email | null,
    interest: string | null,
    now: Date,
  ): Customer {
    const customer = Customer.create('customer', fullName, phone, email, interest, now);
    customer.documentId = documentId;
    customer.raiseCustomerRegistered(now);
    return customer;
  }

  convertToCustomer(documentId: DocumentId, now: Date): void {
    if (this.type === 'customer') {
      throw new DomainException('customer.already_customer', 'La persona ya es cliente.');
    }
    this.type = 'customer';
    this.documentId = documentId;
    this.updatedAt = now;
    this.raiseCustomerRegistered(now);
  }

  updateContact(fullName: string, phone: string, email: Email | null, interest: string | null, now: Date): void {
    this.fullName = validName(fullName);
    this.phone = validPhone(phone);
    this.email = email;
    this.interest = Guard.optional(interest);
    this.updatedAt = now;
    this.emit({
      type: 'CustomerContactUpdated',
      occurredAt: now,
      customerId: this.id,
      fullName: this.fullName,
      phone: this.phone,
      email: this.email?.value ?? null,
    });
  }

  private raiseCustomerRegistered(now: Date): void {
    this.emit({
      type: 'CustomerRegistered',
      occurredAt: now,
      customerId: this.id,
      fullName: this.fullName,
      documentId: this.documentId?.value ?? '',
      phone: this.phone,
      email: this.email?.value ?? null,
    });
  }

  private emit(event: CustomerDomainEvent): void {
    this.raise(event);
  }

  private static create(
    type: CustomerType,
    fullName: string,
    phone: string,
    email: Email | null,
    interest: string | null,
    now: Date,
  ): Customer {
    const customer = new Customer();
    customer.type = type;
    customer.fullName = validName(fullName);
    customer.phone = validPhone(phone);
    customer.email = email;
    customer.interest = Guard.optional(interest);
    customer.createdAt = now;
    customer.updatedAt = now;
    return customer;
  }
}

function validName(fullName: string): string {
  return Guard.required(fullName, 'customer.full_name_required', 'El nombre completo es obligatorio.');
}

function validPhone(phone: string): string {
  const normalized = (phone ?? '').trim();
  if (!/^\+?[0-9]{7,15}$/.test(normalized)) {
    throw new DomainException('customer.invalid_phone', 'El teléfono debe tener entre 7 y 15 dígitos.');
  }
  return normalized;
}
