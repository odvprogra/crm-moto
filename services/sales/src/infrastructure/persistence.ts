import { EntitySchema, In, LessThan, LessThanOrEqual, type EntityManager } from 'typeorm';
import { Customer, DocumentId, Email, type CustomerType } from '../domain/customers.js';
import {
  Opportunity,
  OpportunityActivity,
  type ActivityType,
  type LeadSource,
  type LostReasonCode,
  type OpportunityStage,
  type PaymentPreference,
} from '../domain/opportunities.js';
import { Quotation, QuotationItem, type DiscountType, type QuotationStatus, type UnitSnapshot } from '../domain/quotations.js';
import { Reservation, type ReservationStatus } from '../domain/reservations.js';
import { Sale, type PaymentMethod, type SaleStatus } from '../domain/sales.js';
import { Seller, SellerRef } from '../domain/sellers.js';
import type { AggregateRoot } from '../domain/shared/domain.js';
import type {
  CustomerRepository,
  OpportunityRepository,
  QuotationRepository,
  ReservationRepository,
  SaleRepository,
  SellerRepository,
} from '../application/ports.js';
import { decimalTransformer } from './shared/database.js';
import type { Persister, TypeOrmUnitOfWork } from './shared/unit-of-work.js';

/*
 * TypeORM escribe filas planas (un esquema por tabla) y cada repositorio arma o desarma su agregado:
 * así el dominio no depende de TypeORM (regla 2) y los value objects de varias columnas (vendedor,
 * unidad) no necesitan configuración especial. Las tablas son las mismas que creó la versión .NET.
 */

const uuid = { type: 'uuid' as const };
const nullableUuid = { type: 'uuid' as const, nullable: true };
const ts = { type: 'timestamp with time zone' as const };
const nullableTs = { ...ts, nullable: true };
const money = { type: 'numeric' as const, precision: 12, scale: 2, transformer: decimalTransformer };
const text = (length: number, nullable = false) => ({ type: 'varchar' as const, length, nullable });

const sellerColumns = { sellerId: { name: 'seller_id', ...uuid }, sellerName: { name: 'seller_name', ...text(120) } };
const unitColumns = {
  unitId: { name: 'unit_id', ...uuid },
  unitIdentifier: { name: 'unit_identifier', ...text(30) },
  unitDescription: { name: 'unit_description', ...text(200) },
  unitColor: { name: 'unit_color', ...text(40) },
  unitPrice: { name: 'unit_price', ...money },
};

interface SellerColumns {
  sellerId: string;
  sellerName: string;
}

interface UnitColumns {
  unitId: string;
  unitIdentifier: string;
  unitDescription: string;
  unitColor: string;
  unitPrice: number;
}

const toUnit = (row: UnitColumns): UnitSnapshot => ({
  unitId: row.unitId,
  identifier: row.unitIdentifier,
  description: row.unitDescription,
  color: row.unitColor,
  price: row.unitPrice,
});

const fromUnit = (unit: UnitSnapshot): UnitColumns => ({
  unitId: unit.unitId,
  unitIdentifier: unit.identifier,
  unitDescription: unit.description,
  unitColor: unit.color,
  unitPrice: unit.price,
});

const fromSeller = (seller: SellerRef): SellerColumns => ({ sellerId: seller.id, sellerName: seller.name });

// Filas

interface CustomerRow {
  id: string;
  type: CustomerType;
  fullName: string;
  documentId: string | null;
  phone: string;
  email: string | null;
  interest: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface SellerRow {
  id: string;
  fullName: string;
  isActive: boolean;
  updatedAt: Date;
}

interface OpportunityRow extends SellerColumns {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  source: LeadSource;
  interest: string;
  budget: number | null;
  paymentPreference: PaymentPreference;
  stage: OpportunityStage;
  quotedAt: Date | null;
  firstActivityAt: Date | null;
  nextActionAt: Date | null;
  nextActionNote: string | null;
  nextActionRemindedAt: Date | null;
  saleId: string | null;
  lostReasonCode: LostReasonCode | null;
  lostReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  closedAt: Date | null;
}

interface ActivityRow {
  id: string;
  opportunityId: string;
  type: ActivityType;
  notes: string;
  occurredAt: Date;
  authorId: string;
  authorName: string;
  createdAt: Date;
}

interface QuotationRow extends SellerColumns, UnitColumns {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  opportunityId: string | null;
  discountType: DiscountType;
  discountValue: number;
  subtotal: number;
  discountAmount: number;
  total: number;
  status: QuotationStatus;
  validUntil: Date;
  createdAt: Date;
  sentAt: Date | null;
  acceptedAt: Date | null;
  closedAt: Date | null;
  reservationId: string | null;
}

interface QuotationItemRow {
  id: string;
  quotationId: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

interface ReservationRow extends SellerColumns, UnitColumns {
  id: string;
  quotationId: string;
  customerId: string;
  customerName: string;
  opportunityId: string | null;
  status: ReservationStatus;
  requestedAt: Date;
  activatedAt: Date | null;
  expiresAt: Date | null;
  closedAt: Date | null;
  reason: string | null;
  unitReleasedAt: Date | null;
}

interface SaleRow extends SellerColumns, UnitColumns {
  id: string;
  number: string;
  reservationId: string;
  quotationId: string;
  customerId: string;
  customerName: string;
  opportunityId: string | null;
  total: number;
  paymentMethod: PaymentMethod;
  paymentReference: string;
  status: SaleStatus;
  confirmedAt: Date;
  readyForDeliveryAt: Date | null;
  deliveredAt: Date | null;
  deliveryNotes: string | null;
  ownerAssignedAt: Date | null;
  cancelledAt: Date | null;
  cancelReason: string | null;
  unitReleasedAt: Date | null;
}

// Esquemas

const CustomerSchema = new EntitySchema<CustomerRow>({
  name: 'CustomerRow',
  tableName: 'customers',
  columns: {
    id: { ...uuid, primary: true },
    type: text(20),
    fullName: { name: 'full_name', ...text(120) },
    documentId: { name: 'document_id', ...text(20, true) },
    phone: text(20),
    email: text(160, true),
    interest: text(300, true),
    createdAt: { name: 'created_at', ...ts },
    updatedAt: { name: 'updated_at', ...ts },
  },
});

const SellerSchema = new EntitySchema<SellerRow>({
  name: 'SellerRow',
  tableName: 'sellers',
  columns: {
    id: { ...uuid, primary: true },
    fullName: { name: 'full_name', ...text(120) },
    isActive: { name: 'is_active', type: 'boolean' },
    updatedAt: { name: 'updated_at', ...ts },
  },
});

const OpportunitySchema = new EntitySchema<OpportunityRow>({
  name: 'OpportunityRow',
  tableName: 'opportunities',
  columns: {
    id: { ...uuid, primary: true },
    number: text(20),
    customerId: { name: 'customer_id', ...uuid },
    customerName: { name: 'customer_name', ...text(120) },
    ...sellerColumns,
    source: text(20),
    interest: text(200),
    budget: { ...money, nullable: true },
    paymentPreference: { name: 'payment_preference', ...text(20) },
    stage: text(20),
    quotedAt: { name: 'quoted_at', ...nullableTs },
    firstActivityAt: { name: 'first_activity_at', ...nullableTs },
    nextActionAt: { name: 'next_action_at', ...nullableTs },
    nextActionNote: { name: 'next_action_note', ...text(300, true) },
    nextActionRemindedAt: { name: 'next_action_reminded_at', ...nullableTs },
    saleId: { name: 'sale_id', ...nullableUuid },
    lostReasonCode: { name: 'lost_reason_code', ...text(30, true) },
    lostReason: { name: 'lost_reason', ...text(300, true) },
    createdAt: { name: 'created_at', ...ts },
    updatedAt: { name: 'updated_at', ...ts },
    closedAt: { name: 'closed_at', ...nullableTs },
  },
});

const ActivitySchema = new EntitySchema<ActivityRow>({
  name: 'ActivityRow',
  tableName: 'opportunity_activities',
  columns: {
    id: { ...uuid, primary: true },
    opportunityId: { name: 'opportunity_id', ...uuid },
    type: text(20),
    notes: text(500),
    occurredAt: { name: 'occurred_at', ...ts },
    authorId: { name: 'author_id', ...uuid },
    authorName: { name: 'author_name', ...text(120) },
    createdAt: { name: 'created_at', ...ts },
  },
});

const QuotationSchema = new EntitySchema<QuotationRow>({
  name: 'QuotationRow',
  tableName: 'quotations',
  columns: {
    id: { ...uuid, primary: true },
    number: text(20),
    customerId: { name: 'customer_id', ...uuid },
    customerName: { name: 'customer_name', ...text(120) },
    ...sellerColumns,
    opportunityId: { name: 'opportunity_id', ...nullableUuid },
    ...unitColumns,
    discountType: { name: 'discount_type', ...text(20) },
    discountValue: { name: 'discount_value', ...money },
    subtotal: money,
    discountAmount: { name: 'discount_amount', ...money },
    total: money,
    status: text(20),
    validUntil: { name: 'valid_until', ...ts },
    createdAt: { name: 'created_at', ...ts },
    sentAt: { name: 'sent_at', ...nullableTs },
    acceptedAt: { name: 'accepted_at', ...nullableTs },
    closedAt: { name: 'closed_at', ...nullableTs },
    reservationId: { name: 'reservation_id', ...nullableUuid },
  },
});

const QuotationItemSchema = new EntitySchema<QuotationItemRow>({
  name: 'QuotationItemRow',
  tableName: 'quotation_items',
  columns: {
    id: { ...uuid, primary: true },
    quotationId: { name: 'quotation_id', ...uuid },
    description: text(120),
    quantity: { type: 'integer' },
    unitPrice: { name: 'unit_price', ...money },
  },
});

const ReservationSchema = new EntitySchema<ReservationRow>({
  name: 'ReservationRow',
  tableName: 'reservations',
  columns: {
    id: { ...uuid, primary: true },
    quotationId: { name: 'quotation_id', ...uuid },
    customerId: { name: 'customer_id', ...uuid },
    customerName: { name: 'customer_name', ...text(120) },
    ...sellerColumns,
    opportunityId: { name: 'opportunity_id', ...nullableUuid },
    ...unitColumns,
    status: text(20),
    requestedAt: { name: 'requested_at', ...ts },
    activatedAt: { name: 'activated_at', ...nullableTs },
    expiresAt: { name: 'expires_at', ...nullableTs },
    closedAt: { name: 'closed_at', ...nullableTs },
    reason: text(300, true),
    unitReleasedAt: { name: 'unit_released_at', ...nullableTs },
  },
});

const SaleSchema = new EntitySchema<SaleRow>({
  name: 'SaleRow',
  tableName: 'sales',
  columns: {
    id: { ...uuid, primary: true },
    number: text(20),
    reservationId: { name: 'reservation_id', ...uuid },
    quotationId: { name: 'quotation_id', ...uuid },
    customerId: { name: 'customer_id', ...uuid },
    customerName: { name: 'customer_name', ...text(120) },
    ...sellerColumns,
    opportunityId: { name: 'opportunity_id', ...nullableUuid },
    ...unitColumns,
    total: money,
    paymentMethod: { name: 'payment_method', ...text(20) },
    paymentReference: { name: 'payment_reference', ...text(60) },
    status: text(30),
    confirmedAt: { name: 'confirmed_at', ...ts },
    readyForDeliveryAt: { name: 'ready_for_delivery_at', ...nullableTs },
    deliveredAt: { name: 'delivered_at', ...nullableTs },
    deliveryNotes: { name: 'delivery_notes', ...text(300, true) },
    ownerAssignedAt: { name: 'owner_assigned_at', ...nullableTs },
    cancelledAt: { name: 'cancelled_at', ...nullableTs },
    cancelReason: { name: 'cancel_reason', ...text(300, true) },
    unitReleasedAt: { name: 'unit_released_at', ...nullableTs },
  },
});

export const salesEntities = [
  CustomerSchema,
  SellerSchema,
  OpportunitySchema,
  ActivitySchema,
  QuotationSchema,
  QuotationItemSchema,
  ReservationSchema,
  SaleSchema,
];

const LOCK = { mode: 'pessimistic_write' as const };

/** Base común: mapa de identidad, bloqueo al cargar para modificar y registro en la unidad de trabajo. */
abstract class Repository<T extends AggregateRoot> implements Persister {
  constructor(
    protected readonly unitOfWork: TypeOrmUnitOfWork,
    private readonly type: abstract new () => T,
  ) {}

  protected get manager(): EntityManager {
    return this.unitOfWork.manager;
  }

  /** Devuelve la instancia ya cargada en esta transacción o la arma a partir de la fila. */
  protected async load(id: string, read: () => Promise<T | null>): Promise<T | null> {
    const tracked = this.unitOfWork.tracked(this.type, id);
    if (tracked) {
      return tracked;
    }
    const aggregate = await read();
    if (aggregate) {
      this.unitOfWork.track(aggregate);
    }
    return aggregate;
  }

  protected async loadMany(rows: { id: string }[], hydrate: (row: never) => Promise<T> | T): Promise<T[]> {
    const result: T[] = [];
    for (const row of rows) {
      const tracked = this.unitOfWork.tracked(this.type, row.id);
      const aggregate = tracked ?? (await hydrate(row as never));
      if (!tracked) {
        this.unitOfWork.track(aggregate);
      }
      result.push(aggregate);
    }
    return result;
  }

  add(aggregate: T): void {
    this.unitOfWork.track(aggregate);
  }

  abstract persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void>;

  protected async nextValue(sequence: string): Promise<number> {
    const [row] = (await this.manager.query(`SELECT nextval('${sequence}')::bigint AS value`)) as { value: string }[];
    return Number(row!.value);
  }
}

const pad = (value: number) => String(value).padStart(6, '0');

export class SqlCustomerRepository extends Repository<Customer> implements CustomerRepository {
  constructor(unitOfWork: TypeOrmUnitOfWork) {
    super(unitOfWork, Customer);
  }

  get(id: string): Promise<Customer | null> {
    return this.load(id, async () => {
      const row = await this.manager.findOne(CustomerSchema, { where: { id }, lock: LOCK });
      return row ? hydrateCustomer(row) : null;
    });
  }

  async documentExists(documentId: DocumentId): Promise<boolean> {
    return (await this.manager.count(CustomerSchema, { where: { documentId: documentId.value } })) > 0;
  }

  async persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void> {
    const c = aggregate as Customer;
    await manager.upsert(
      CustomerSchema,
      {
        id: c.id,
        type: c.type,
        fullName: c.fullName,
        documentId: c.documentId?.value ?? null,
        phone: c.phone,
        email: c.email?.value ?? null,
        interest: c.interest,
        createdAt: c.createdAt,
        updatedAt: c.updatedAt,
      },
      ['id'],
    );
  }
}

function hydrateCustomer(row: CustomerRow): Customer {
  return Object.assign(new Customer(), {
    id: row.id,
    type: row.type,
    fullName: row.fullName,
    documentId: row.documentId ? DocumentId.create(row.documentId) : null,
    phone: row.phone,
    email: row.email ? Email.create(row.email) : null,
    interest: row.interest,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  });
}

export class SqlSellerRepository extends Repository<Seller> implements SellerRepository {
  constructor(unitOfWork: TypeOrmUnitOfWork) {
    super(unitOfWork, Seller);
  }

  get(id: string): Promise<Seller | null> {
    return this.load(id, async () => {
      const row = await this.manager.findOne(SellerSchema, { where: { id }, lock: LOCK });
      return row ? Object.assign(new Seller(), row) : null;
    });
  }

  async persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void> {
    const s = aggregate as Seller;
    await manager.upsert(SellerSchema, { id: s.id, fullName: s.fullName, isActive: s.isActive, updatedAt: s.updatedAt }, ['id']);
  }
}

export class SqlOpportunityRepository extends Repository<Opportunity> implements OpportunityRepository {
  constructor(unitOfWork: TypeOrmUnitOfWork) {
    super(unitOfWork, Opportunity);
  }

  get(id: string): Promise<Opportunity | null> {
    return this.load(id, async () => {
      const row = await this.manager.findOne(OpportunitySchema, { where: { id }, lock: LOCK });
      return row ? this.hydrate(row) : null;
    });
  }

  async listDueFollowUps(now: Date): Promise<Opportunity[]> {
    const rows = await this.manager.find(OpportunitySchema, {
      where: { nextActionAt: LessThanOrEqual(now), stage: In(['new', 'contacted', 'qualified', 'test_drive', 'quoted', 'negotiation']) },
      order: { nextActionAt: 'ASC' },
      take: 50,
      lock: LOCK,
    });
    return this.loadMany(
      rows.filter((r) => r.nextActionRemindedAt === null),
      (row: OpportunityRow) => this.hydrate(row),
    );
  }

  async nextNumber(): Promise<string> {
    return `OPO-${pad(await this.nextValue('opportunity_numbers'))}`;
  }

  private async hydrate(row: OpportunityRow): Promise<Opportunity> {
    const activities = await this.manager.find(ActivitySchema, { where: { opportunityId: row.id } });
    const { sellerId, sellerName, ...fields } = row;
    return Object.assign(new Opportunity(), fields, {
      seller: SellerRef.restore(sellerId, sellerName),
      activities: activities.map((a) => Object.assign(new OpportunityActivity(), a)),
    });
  }

  async persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void> {
    const o = aggregate as Opportunity;
    await manager.upsert(
      OpportunitySchema,
      {
        id: o.id,
        number: o.number,
        customerId: o.customerId,
        customerName: o.customerName,
        ...fromSeller(o.seller),
        source: o.source,
        interest: o.interest,
        budget: o.budget,
        paymentPreference: o.paymentPreference,
        stage: o.stage,
        quotedAt: o.quotedAt,
        firstActivityAt: o.firstActivityAt,
        nextActionAt: o.nextActionAt,
        nextActionNote: o.nextActionNote,
        nextActionRemindedAt: o.nextActionRemindedAt,
        saleId: o.saleId,
        lostReasonCode: o.lostReasonCode,
        lostReason: o.lostReason,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
        closedAt: o.closedAt,
      },
      ['id'],
    );
    if (o.activities.length > 0) {
      await manager.upsert(
        ActivitySchema,
        o.activities.map((a) => ({
          id: a.id,
          opportunityId: o.id,
          type: a.type,
          notes: a.notes,
          occurredAt: a.occurredAt,
          authorId: a.authorId,
          authorName: a.authorName,
          createdAt: a.createdAt,
        })),
        ['id'],
      );
    }
  }
}

export class SqlQuotationRepository extends Repository<Quotation> implements QuotationRepository {
  constructor(unitOfWork: TypeOrmUnitOfWork) {
    super(unitOfWork, Quotation);
  }

  get(id: string): Promise<Quotation | null> {
    return this.load(id, async () => {
      const row = await this.manager.findOne(QuotationSchema, { where: { id }, lock: LOCK });
      return row ? this.hydrate(row) : null;
    });
  }

  async listOpenPastValidity(now: Date): Promise<Quotation[]> {
    const rows = await this.manager.find(QuotationSchema, {
      where: { status: In(['created', 'sent']), validUntil: LessThan(now) },
      lock: LOCK,
    });
    return this.loadMany(rows, (row: QuotationRow) => this.hydrate(row));
  }

  async nextNumber(): Promise<string> {
    return `COT-${pad(await this.nextValue('quotation_numbers'))}`;
  }

  private async hydrate(row: QuotationRow): Promise<Quotation> {
    const items = await this.manager.find(QuotationItemSchema, { where: { quotationId: row.id } });
    return Object.assign(new Quotation(), {
      id: row.id,
      number: row.number,
      customerId: row.customerId,
      customerName: row.customerName,
      seller: SellerRef.restore(row.sellerId, row.sellerName),
      opportunityId: row.opportunityId,
      unit: toUnit(row),
      items: items.map((i) => Object.assign(new QuotationItem(), i)),
      discountType: row.discountType,
      discountValue: row.discountValue,
      subtotal: row.subtotal,
      discountAmount: row.discountAmount,
      total: row.total,
      status: row.status,
      validUntil: row.validUntil,
      createdAt: row.createdAt,
      sentAt: row.sentAt,
      acceptedAt: row.acceptedAt,
      closedAt: row.closedAt,
      reservationId: row.reservationId,
    });
  }

  async persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void> {
    const q = aggregate as Quotation;
    await manager.upsert(
      QuotationSchema,
      {
        id: q.id,
        number: q.number,
        customerId: q.customerId,
        customerName: q.customerName,
        ...fromSeller(q.seller),
        opportunityId: q.opportunityId,
        ...fromUnit(q.unit),
        discountType: q.discountType,
        discountValue: q.discountValue,
        subtotal: q.subtotal,
        discountAmount: q.discountAmount,
        total: q.total,
        status: q.status,
        validUntil: q.validUntil,
        createdAt: q.createdAt,
        sentAt: q.sentAt,
        acceptedAt: q.acceptedAt,
        closedAt: q.closedAt,
        reservationId: q.reservationId,
      },
      ['id'],
    );
    if (q.items.length > 0) {
      await manager.upsert(
        QuotationItemSchema,
        q.items.map((i) => ({ id: i.id, quotationId: q.id, description: i.description, quantity: i.quantity, unitPrice: i.unitPrice })),
        ['id'],
      );
    }
  }
}

export class SqlReservationRepository extends Repository<Reservation> implements ReservationRepository {
  constructor(unitOfWork: TypeOrmUnitOfWork) {
    super(unitOfWork, Reservation);
  }

  get(id: string): Promise<Reservation | null> {
    return this.load(id, async () => {
      const row = await this.manager.findOne(ReservationSchema, { where: { id }, lock: LOCK });
      return row ? hydrateReservation(row) : null;
    });
  }

  async listActivePastExpiration(now: Date): Promise<Reservation[]> {
    const rows = await this.manager.find(ReservationSchema, {
      where: { status: 'active', expiresAt: LessThanOrEqual(now) },
      lock: LOCK,
    });
    return this.loadMany(rows, (row: ReservationRow) => hydrateReservation(row));
  }

  async persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void> {
    const r = aggregate as Reservation;
    await manager.upsert(
      ReservationSchema,
      {
        id: r.id,
        quotationId: r.quotationId,
        customerId: r.customerId,
        customerName: r.customerName,
        ...fromSeller(r.seller),
        opportunityId: r.opportunityId,
        ...fromUnit(r.unit),
        status: r.status,
        requestedAt: r.requestedAt,
        activatedAt: r.activatedAt,
        expiresAt: r.expiresAt,
        closedAt: r.closedAt,
        reason: r.reason,
        unitReleasedAt: r.unitReleasedAt,
      },
      ['id'],
    );
  }
}

function hydrateReservation(row: ReservationRow): Reservation {
  return Object.assign(new Reservation(), {
    id: row.id,
    quotationId: row.quotationId,
    customerId: row.customerId,
    customerName: row.customerName,
    seller: SellerRef.restore(row.sellerId, row.sellerName),
    opportunityId: row.opportunityId,
    unit: toUnit(row),
    status: row.status,
    requestedAt: row.requestedAt,
    activatedAt: row.activatedAt,
    expiresAt: row.expiresAt,
    closedAt: row.closedAt,
    reason: row.reason,
    unitReleasedAt: row.unitReleasedAt,
  });
}

export class SqlSaleRepository extends Repository<Sale> implements SaleRepository {
  constructor(unitOfWork: TypeOrmUnitOfWork) {
    super(unitOfWork, Sale);
  }

  get(id: string): Promise<Sale | null> {
    return this.load(id, async () => {
      const row = await this.manager.findOne(SaleSchema, { where: { id }, lock: LOCK });
      if (!row) {
        return null;
      }
      const { sellerId, sellerName, unitId, unitIdentifier, unitDescription, unitColor, unitPrice, ...fields } = row;
      return Object.assign(new Sale(), fields, {
        seller: SellerRef.restore(sellerId, sellerName),
        unit: toUnit({ unitId, unitIdentifier, unitDescription, unitColor, unitPrice }),
      });
    });
  }

  async nextNumber(): Promise<string> {
    return `VTA-${pad(await this.nextValue('sale_numbers'))}`;
  }

  async persist(manager: EntityManager, aggregate: AggregateRoot): Promise<void> {
    const s = aggregate as Sale;
    await manager.upsert(
      SaleSchema,
      {
        id: s.id,
        number: s.number,
        reservationId: s.reservationId,
        quotationId: s.quotationId,
        customerId: s.customerId,
        customerName: s.customerName,
        ...fromSeller(s.seller),
        opportunityId: s.opportunityId,
        ...fromUnit(s.unit),
        total: s.total,
        paymentMethod: s.paymentMethod,
        paymentReference: s.paymentReference,
        status: s.status,
        confirmedAt: s.confirmedAt,
        readyForDeliveryAt: s.readyForDeliveryAt,
        deliveredAt: s.deliveredAt,
        deliveryNotes: s.deliveryNotes,
        ownerAssignedAt: s.ownerAssignedAt,
        cancelledAt: s.cancelledAt,
        cancelReason: s.cancelReason,
        unitReleasedAt: s.unitReleasedAt,
      },
      ['id'],
    );
  }
}
