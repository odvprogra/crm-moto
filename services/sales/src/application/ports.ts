import type { Customer, DocumentId } from '../domain/customers.js';
import type { Opportunity } from '../domain/opportunities.js';
import type { Quotation } from '../domain/quotations.js';
import type { Reservation } from '../domain/reservations.js';
import type { PaymentMethod, Sale, SimulatedPayment } from '../domain/sales.js';
import type { Seller } from '../domain/sellers.js';
import { EMPTY_ID } from '../domain/shared/domain.js';
import type { CurrentUser } from './shared/application.js';

export interface CustomerRepository {
  get(id: string): Promise<Customer | null>;
  documentExists(documentId: DocumentId): Promise<boolean>;
  add(customer: Customer): void;
}

export interface QuotationRepository {
  get(id: string): Promise<Quotation | null>;
  listOpenPastValidity(now: Date): Promise<Quotation[]>;
  nextNumber(): Promise<string>;
  add(quotation: Quotation): void;
}

export interface ReservationRepository {
  get(id: string): Promise<Reservation | null>;
  listActivePastExpiration(now: Date): Promise<Reservation[]>;
  add(reservation: Reservation): void;
}

export interface SaleRepository {
  get(id: string): Promise<Sale | null>;
  nextNumber(): Promise<string>;
  add(sale: Sale): void;
}

export interface OpportunityRepository {
  get(id: string): Promise<Opportunity | null>;
  listDueFollowUps(now: Date): Promise<Opportunity[]>;
  nextNumber(): Promise<string>;
  add(opportunity: Opportunity): void;
}

export interface SellerRepository {
  get(id: string): Promise<Seller | null>;
  add(seller: Seller): void;
}

/** Unidad tal como la informa Motorcycle por su API (consulta síncrona al cotizar). */
export interface CatalogUnit {
  id: string;
  identifier: string;
  description: string;
  color: string;
  price: number;
  status: string;
}

export interface MotorcycleCatalog {
  getUnit(unitId: string, actor: Actor): Promise<CatalogUnit | null>;
}

export interface PaymentSimulator {
  process(method: PaymentMethod, reference: string | null, amount: number): SimulatedPayment;
}

export interface SalesSettings {
  quotationValidityDays: number;
  reservationExpirationHours: number;
}

/** Quién ejecuta el caso de uso: el usuario del JWT (con su token, para consultar otros servicios) o el sistema. */
export interface Actor extends CurrentUser {
  authorization: string | null;
}

export const SYSTEM_ACTOR: Actor = { userId: EMPTY_ID, name: 'Sistema', roles: [], authorization: null };
