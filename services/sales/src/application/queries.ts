import type { PageRequest, PagedList } from './shared/application.js';

/** DTOs de lectura (mismos campos que la versión .NET; la API los serializa en camelCase). */

export interface CustomerDto {
  id: string;
  type: string;
  fullName: string;
  documentId: string | null;
  phone: string;
  email: string | null;
  interest: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface SellerRefDto {
  id: string;
  name: string;
}

export interface UnitSnapshotDto {
  unitId: string;
  identifier: string;
  description: string;
  color: string;
  price: number;
}

export interface QuotationSummaryDto {
  id: string;
  number: string;
  customerId: string;
  customerName: string;
  seller: SellerRefDto;
  opportunityId: string | null;
  motorcycleDescription: string;
  total: number;
  status: string;
  validUntil: Date;
  createdAt: Date;
}

export type Dto = Record<string, unknown>;

export interface CustomerFilter {
  search: string | null;
  type: string | null;
}

export interface QuotationFilter {
  status: string | null;
  customerId: string | null;
  search: string | null;
  sellerId: string | null;
  opportunityId: string | null;
}

export interface ReservationFilter {
  status: string | null;
  customerId: string | null;
  sellerId: string | null;
}

export interface SaleFilter {
  status: string | null;
  customerId: string | null;
  search: string | null;
  sellerId: string | null;
}

export interface OpportunityFilter {
  stage: string | null;
  sellerId: string | null;
  customerId: string | null;
  openOnly: boolean;
  search: string | null;
}

/** Lecturas con SQL directo (CQRS ligero). */
export interface SalesQueries {
  listCustomers(page: PageRequest, filter: CustomerFilter): Promise<PagedList<CustomerDto>>;
  getCustomer(id: string): Promise<CustomerDto | null>;
  getCustomerHistory(id: string): Promise<Dto | null>;
  listQuotations(page: PageRequest, filter: QuotationFilter): Promise<PagedList<QuotationSummaryDto>>;
  getQuotation(id: string): Promise<Dto | null>;
  listReservations(page: PageRequest, filter: ReservationFilter): Promise<PagedList<Dto>>;
  getReservation(id: string): Promise<Dto | null>;
  listSales(page: PageRequest, filter: SaleFilter): Promise<PagedList<Dto>>;
  getSale(id: string): Promise<Dto | null>;
  salesSummary(sellerId: string | null): Promise<Dto>;
  listOpportunities(page: PageRequest, filter: OpportunityFilter): Promise<PagedList<Dto>>;
  getOpportunity(id: string): Promise<Dto | null>;
  pipeline(sellerId: string | null): Promise<Dto[]>;
  listSellers(includeInactive: boolean): Promise<Dto[]>;
}
