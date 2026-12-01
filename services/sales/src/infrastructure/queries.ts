import type { EntityManager } from 'typeorm';
import type {
  CustomerDto,
  CustomerFilter,
  Dto,
  OpportunityFilter,
  QuotationFilter,
  QuotationSummaryDto,
  ReservationFilter,
  SaleFilter,
  SalesQueries,
} from '../application/queries.js';
import { likePattern, pagedList, type Clock, type PageRequest, type PagedList } from '../application/shared/application.js';
import { countOf, toNumber } from './shared/database.js';
import type { TypeOrmUnitOfWork } from './shared/unit-of-work.js';

type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const UNIT = 'unit_id, unit_identifier, unit_description, unit_color, unit_price';
const SELLER = 'seller_id, seller_name, opportunity_id';
const QUOTATION = `id, number, customer_id, customer_name, ${SELLER}, ${UNIT}, discount_type, discount_value, subtotal, discount_amount,
  total, status, valid_until, created_at, sent_at, accepted_at, closed_at, reservation_id`;
const RESERVATION = `id, quotation_id, customer_id, customer_name, ${SELLER}, ${UNIT}, status, requested_at, activated_at, expires_at,
  closed_at, reason, unit_released_at`;
const SALE = `id, number, reservation_id, quotation_id, customer_id, customer_name, ${SELLER}, ${UNIT}, total, payment_method,
  payment_reference, status, confirmed_at, ready_for_delivery_at, delivered_at, delivery_notes, owner_assigned_at,
  cancelled_at, cancel_reason, unit_released_at`;
const OPPORTUNITY = `o.id, o.number, o.customer_id, o.customer_name, o.seller_id, o.seller_name, o.source, o.interest, o.budget,
  o.payment_preference, o.stage, o.quoted_at, o.first_activity_at, o.next_action_at, o.next_action_note, o.sale_id,
  o.lost_reason_code, o.lost_reason, o.created_at, o.updated_at, o.closed_at,
  (SELECT max(a.occurred_at) FROM opportunity_activities a WHERE a.opportunity_id = o.id) AS last_activity_at`;
const CUSTOMER = 'id, type, full_name, document_id, phone, email, interest, created_at, updated_at';
const STAGES = ['new', 'contacted', 'qualified', 'test_drive', 'quoted', 'negotiation', 'won', 'lost'];

const seller = (r: Row) => ({ id: r.seller_id, name: r.seller_name });
const unit = (r: Row) => ({
  unitId: r.unit_id,
  identifier: r.unit_identifier,
  description: r.unit_description,
  color: r.unit_color,
  price: toNumber(r.unit_price),
});
const nullableNumber = (value: unknown) => (value === null || value === undefined ? null : Number(value));

const toCustomer = (r: Row): CustomerDto => ({
  id: r.id,
  type: r.type,
  fullName: r.full_name,
  documentId: r.document_id,
  phone: r.phone,
  email: r.email,
  interest: r.interest,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const toQuotationSummary = (r: Row): QuotationSummaryDto => ({
  id: r.id,
  number: r.number,
  customerId: r.customer_id,
  customerName: r.customer_name,
  seller: seller(r),
  opportunityId: r.opportunity_id,
  motorcycleDescription: r.unit_description,
  total: toNumber(r.total),
  status: r.status,
  validUntil: r.valid_until,
  createdAt: r.created_at,
});

const toReservation = (r: Row): Dto => ({
  id: r.id,
  quotationId: r.quotation_id,
  customerId: r.customer_id,
  customerName: r.customer_name,
  seller: seller(r),
  opportunityId: r.opportunity_id,
  unit: unit(r),
  status: r.status,
  requestedAt: r.requested_at,
  activatedAt: r.activated_at,
  expiresAt: r.expires_at,
  closedAt: r.closed_at,
  reason: r.reason,
  unitReleasedAt: r.unit_released_at,
});

const toSale = (r: Row): Dto => ({
  id: r.id,
  number: r.number,
  reservationId: r.reservation_id,
  quotationId: r.quotation_id,
  customerId: r.customer_id,
  customerName: r.customer_name,
  seller: seller(r),
  opportunityId: r.opportunity_id,
  unit: unit(r),
  total: toNumber(r.total),
  paymentMethod: r.payment_method,
  paymentReference: r.payment_reference,
  status: r.status,
  confirmedAt: r.confirmed_at,
  readyForDeliveryAt: r.ready_for_delivery_at,
  deliveredAt: r.delivered_at,
  deliveryNotes: r.delivery_notes,
  ownerAssignedAt: r.owner_assigned_at,
  cancelledAt: r.cancelled_at,
  cancelReason: r.cancel_reason,
  unitReleasedAt: r.unit_released_at,
});

const toOpportunitySummary = (r: Row): Dto => ({
  id: r.id,
  number: r.number,
  customerId: r.customer_id,
  customerName: r.customer_name,
  seller: seller(r),
  source: r.source,
  interest: r.interest,
  budget: nullableNumber(r.budget),
  paymentPreference: r.payment_preference,
  stage: r.stage,
  lastActivityAt: r.last_activity_at,
  firstActivityAt: r.first_activity_at,
  nextActionAt: r.next_action_at,
  nextActionNote: r.next_action_note,
  lostReasonCode: r.lost_reason_code,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  closedAt: r.closed_at,
});

/** Inicio del mes en Bolivia (UTC-4), en UTC: los resúmenes "del mes" usan el calendario local. */
export function monthStartUtc(now: Date): Date {
  const local = new Date(now.getTime() - 4 * 60 * 60 * 1000);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1, 4, 0, 0));
}

/** Lecturas con SQL directo (el equivalente a Dapper): devuelven DTOs. */
export class SqlSalesQueries implements SalesQueries {
  constructor(
    private readonly unitOfWork: TypeOrmUnitOfWork,
    private readonly clock: Clock,
  ) {}

  private get db(): EntityManager {
    return this.unitOfWork.manager;
  }

  private async page<T>(table: string, columns: string, filter: string, params: unknown[], order: string, page: PageRequest, map: (r: Row) => T) {
    const total = countOf(await this.db.query(`SELECT count(*)::int AS count FROM ${table} ${filter}`, params));
    const n = params.length;
    const rows = (await this.db.query(`SELECT ${columns} FROM ${table} ${filter} ORDER BY ${order} LIMIT $${n + 1} OFFSET $${n + 2}`, [
      ...params,
      page.size,
      page.offset,
    ])) as Row[];
    return pagedList(rows.map(map), page, total);
  }

  // Clientes

  listCustomers(page: PageRequest, f: CustomerFilter): Promise<PagedList<CustomerDto>> {
    const filter = `WHERE ($1::text IS NULL OR type = $1)
      AND ($2::text IS NULL OR full_name ILIKE $2 OR document_id ILIKE $2 OR phone ILIKE $2 OR email ILIKE $2)`;
    return this.page('customers', CUSTOMER, filter, [f.type, likePattern(f.search)], 'full_name', page, toCustomer);
  }

  async getCustomer(id: string): Promise<CustomerDto | null> {
    const [row] = (await this.db.query(`SELECT ${CUSTOMER} FROM customers WHERE id = $1`, [id])) as Row[];
    return row ? toCustomer(row) : null;
  }

  async getCustomerHistory(id: string): Promise<Dto | null> {
    const customer = await this.getCustomer(id);
    if (!customer) {
      return null;
    }
    const opportunities = (await this.db.query(
      `SELECT ${OPPORTUNITY} FROM opportunities o WHERE o.customer_id = $1 ORDER BY o.created_at DESC`,
      [id],
    )) as Row[];
    const quotations = (await this.db.query(`SELECT ${QUOTATION} FROM quotations WHERE customer_id = $1 ORDER BY created_at DESC`, [id])) as Row[];
    const reservations = (await this.db.query(
      `SELECT ${RESERVATION} FROM reservations WHERE customer_id = $1 ORDER BY requested_at DESC`,
      [id],
    )) as Row[];
    const sales = (await this.db.query(`SELECT ${SALE} FROM sales WHERE customer_id = $1 ORDER BY confirmed_at DESC`, [id])) as Row[];
    return {
      customer,
      opportunities: opportunities.map(toOpportunitySummary),
      quotations: quotations.map(toQuotationSummary),
      reservations: reservations.map(toReservation),
      sales: sales.map(toSale),
    };
  }

  // Cotizaciones

  listQuotations(page: PageRequest, f: QuotationFilter): Promise<PagedList<QuotationSummaryDto>> {
    const filter = `WHERE ($1::text IS NULL OR status = $1)
      AND ($2::uuid IS NULL OR customer_id = $2)
      AND ($3::uuid IS NULL OR seller_id = $3)
      AND ($4::uuid IS NULL OR opportunity_id = $4)
      AND ($5::text IS NULL OR number ILIKE $5 OR customer_name ILIKE $5 OR unit_description ILIKE $5)`;
    const params = [f.status, f.customerId, f.sellerId, f.opportunityId, likePattern(f.search)];
    return this.page('quotations', QUOTATION, filter, params, 'created_at DESC', page, toQuotationSummary);
  }

  async getQuotation(id: string): Promise<Dto | null> {
    const [r] = (await this.db.query(`SELECT ${QUOTATION} FROM quotations WHERE id = $1`, [id])) as Row[];
    if (!r) {
      return null;
    }
    const items = (await this.db.query(
      'SELECT id, description, quantity, unit_price, quantity * unit_price AS total FROM quotation_items WHERE quotation_id = $1 ORDER BY description',
      [id],
    )) as Row[];
    return {
      id: r.id,
      number: r.number,
      customerId: r.customer_id,
      customerName: r.customer_name,
      seller: seller(r),
      opportunityId: r.opportunity_id,
      unit: unit(r),
      items: items.map((i) => ({
        id: i.id,
        description: i.description,
        quantity: i.quantity,
        unitPrice: toNumber(i.unit_price),
        total: toNumber(i.total),
      })),
      discountType: r.discount_type,
      discountValue: toNumber(r.discount_value),
      subtotal: toNumber(r.subtotal),
      discountAmount: toNumber(r.discount_amount),
      total: toNumber(r.total),
      status: r.status,
      validUntil: r.valid_until,
      createdAt: r.created_at,
      sentAt: r.sent_at,
      acceptedAt: r.accepted_at,
      closedAt: r.closed_at,
      reservationId: r.reservation_id,
    };
  }

  // Reservas y ventas

  listReservations(page: PageRequest, f: ReservationFilter): Promise<PagedList<Dto>> {
    const filter = `WHERE ($1::text IS NULL OR status = $1)
      AND ($2::uuid IS NULL OR customer_id = $2)
      AND ($3::uuid IS NULL OR seller_id = $3)`;
    return this.page('reservations', RESERVATION, filter, [f.status, f.customerId, f.sellerId], 'requested_at DESC', page, toReservation);
  }

  async getReservation(id: string): Promise<Dto | null> {
    const [row] = (await this.db.query(`SELECT ${RESERVATION} FROM reservations WHERE id = $1`, [id])) as Row[];
    return row ? toReservation(row) : null;
  }

  listSales(page: PageRequest, f: SaleFilter): Promise<PagedList<Dto>> {
    const filter = `WHERE ($1::text IS NULL OR status = $1)
      AND ($2::uuid IS NULL OR customer_id = $2)
      AND ($3::uuid IS NULL OR seller_id = $3)
      AND ($4::text IS NULL OR number ILIKE $4 OR customer_name ILIKE $4 OR unit_description ILIKE $4)`;
    return this.page('sales', SALE, filter, [f.status, f.customerId, f.sellerId, likePattern(f.search)], 'confirmed_at DESC', page, toSale);
  }

  async getSale(id: string): Promise<Dto | null> {
    const [row] = (await this.db.query(`SELECT ${SALE} FROM sales WHERE id = $1`, [id])) as Row[];
    return row ? toSale(row) : null;
  }

  async salesSummary(sellerId: string | null): Promise<Dto> {
    const [r] = (await this.db.query(
      `SELECT
        (SELECT count(*)::int FROM sales WHERE confirmed_at >= $1 AND status <> 'cancelled' AND ($2::uuid IS NULL OR seller_id = $2)) AS sales_this_month,
        (SELECT coalesce(sum(total), 0) FROM sales WHERE confirmed_at >= $1 AND status <> 'cancelled' AND ($2::uuid IS NULL OR seller_id = $2)) AS revenue_this_month,
        (SELECT count(*)::int FROM sales WHERE delivered_at >= $1 AND ($2::uuid IS NULL OR seller_id = $2)) AS delivered_this_month,
        (SELECT count(*)::int FROM reservations WHERE status = 'active' AND ($2::uuid IS NULL OR seller_id = $2)) AS active_reservations,
        (SELECT count(*)::int FROM quotations WHERE status IN ('created', 'sent') AND ($2::uuid IS NULL OR seller_id = $2)) AS open_quotations,
        (SELECT count(*)::int FROM opportunities WHERE stage NOT IN ('won', 'lost') AND ($2::uuid IS NULL OR seller_id = $2)) AS open_opportunities`,
      [monthStartUtc(this.clock.now()), sellerId],
    )) as Row[];
    return {
      salesThisMonth: r!.sales_this_month,
      revenueThisMonth: toNumber(r!.revenue_this_month),
      deliveredThisMonth: r!.delivered_this_month,
      activeReservations: r!.active_reservations,
      openQuotations: r!.open_quotations,
      openOpportunities: r!.open_opportunities,
    };
  }

  // Oportunidades y vendedores

  async listOpportunities(page: PageRequest, f: OpportunityFilter): Promise<PagedList<Dto>> {
    const filter = `WHERE ($1::text IS NULL OR o.stage = $1)
      AND ($2::uuid IS NULL OR o.seller_id = $2)
      AND ($3::uuid IS NULL OR o.customer_id = $3)
      AND (NOT $4 OR o.stage NOT IN ('won', 'lost'))
      AND ($5::text IS NULL OR o.number ILIKE $5 OR o.customer_name ILIKE $5 OR o.interest ILIKE $5)`;
    const params = [f.stage, f.sellerId, f.customerId, f.openOnly, likePattern(f.search)];
    return this.page('opportunities o', OPPORTUNITY, filter, params, 'o.updated_at DESC', page, toOpportunitySummary);
  }

  async getOpportunity(id: string): Promise<Dto | null> {
    const [r] = (await this.db.query(`SELECT ${OPPORTUNITY} FROM opportunities o WHERE o.id = $1`, [id])) as Row[];
    if (!r) {
      return null;
    }
    const activities = (await this.db.query(
      `SELECT id, type, notes, occurred_at, author_id, author_name, created_at FROM opportunity_activities
       WHERE opportunity_id = $1 ORDER BY occurred_at DESC, created_at DESC`,
      [id],
    )) as Row[];
    const quotations = (await this.db.query(`SELECT ${QUOTATION} FROM quotations WHERE opportunity_id = $1 ORDER BY created_at DESC`, [id])) as Row[];
    return {
      id: r.id,
      number: r.number,
      customerId: r.customer_id,
      customerName: r.customer_name,
      seller: seller(r),
      source: r.source,
      interest: r.interest,
      budget: nullableNumber(r.budget),
      paymentPreference: r.payment_preference,
      stage: r.stage,
      quotedAt: r.quoted_at,
      firstActivityAt: r.first_activity_at,
      nextActionAt: r.next_action_at,
      nextActionNote: r.next_action_note,
      saleId: r.sale_id,
      lostReasonCode: r.lost_reason_code,
      lostReason: r.lost_reason,
      createdAt: r.created_at,
      updatedAt: r.updated_at,
      closedAt: r.closed_at,
      activities: activities.map((a) => ({
        id: a.id,
        type: a.type,
        notes: a.notes,
        occurredAt: a.occurred_at,
        author: { id: a.author_id, name: a.author_name },
        createdAt: a.created_at,
      })),
      quotations: quotations.map(toQuotationSummary),
    };
  }

  async pipeline(sellerId: string | null): Promise<Dto[]> {
    const rows = (await this.db.query(
      `SELECT stage, count(*)::int AS count, coalesce(sum(budget), 0) AS budget
       FROM opportunities WHERE ($1::uuid IS NULL OR seller_id = $1) GROUP BY stage`,
      [sellerId],
    )) as Row[];
    const byStage = new Map(rows.map((r) => [r.stage as string, r]));
    // "Estancadas" queda en 0 hasta que se defina cuántos días sin actividad cuentan.
    return STAGES.map((stage) => ({
      stage,
      count: byStage.get(stage)?.count ?? 0,
      budget: toNumber(byStage.get(stage)?.budget ?? 0),
      staleCount: 0,
    }));
  }

  async listSellers(includeInactive: boolean): Promise<Dto[]> {
    const rows = (await this.db.query(
      `SELECT s.id, s.full_name, s.is_active,
        (SELECT count(*)::int FROM opportunities o WHERE o.seller_id = s.id AND o.stage NOT IN ('won', 'lost')) AS open_opportunities,
        (SELECT count(*)::int FROM opportunities o WHERE o.seller_id = s.id AND o.stage = 'won' AND o.closed_at >= $1) AS won_this_month,
        (SELECT count(*)::int FROM opportunities o WHERE o.seller_id = s.id AND o.stage = 'lost' AND o.closed_at >= $1) AS lost_this_month,
        (SELECT count(*)::int FROM sales v WHERE v.seller_id = s.id AND v.confirmed_at >= $1 AND v.status <> 'cancelled') AS sales_this_month,
        (SELECT coalesce(sum(v.total), 0) FROM sales v WHERE v.seller_id = s.id AND v.confirmed_at >= $1 AND v.status <> 'cancelled') AS revenue_this_month,
        (SELECT avg(extract(epoch FROM (o.first_activity_at - o.created_at)) / 60)::float8 FROM opportunities o
          WHERE o.seller_id = s.id AND o.created_at >= $1 AND o.first_activity_at IS NOT NULL) AS avg_first_response_minutes
       FROM sellers s
       WHERE $2 OR s.is_active
       ORDER BY revenue_this_month DESC, s.full_name`,
      [monthStartUtc(this.clock.now()), includeInactive],
    )) as Row[];
    return rows.map((r) => ({
      id: r.id,
      fullName: r.full_name,
      isActive: r.is_active,
      openOpportunities: r.open_opportunities,
      wonThisMonth: r.won_this_month,
      lostThisMonth: r.lost_this_month,
      salesThisMonth: r.sales_this_month,
      revenueThisMonth: toNumber(r.revenue_this_month),
      avgFirstResponseMinutes: nullableNumber(r.avg_first_response_minutes),
      monthlyTargetUnits: 0,
      monthlyTargetAmount: 0,
    }));
  }
}
