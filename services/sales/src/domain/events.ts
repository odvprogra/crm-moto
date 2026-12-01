import type { CustomerDomainEvent } from './customers.js';
import type { OpportunityDomainEvent } from './opportunities.js';
import type { QuotationDomainEvent } from './quotations.js';
import type { ReservationDomainEvent } from './reservations.js';
import type { SaleDomainEvent } from './sales.js';

/** Todos los eventos de dominio de Sales. */
export type SalesDomainEvent =
  | CustomerDomainEvent
  | OpportunityDomainEvent
  | QuotationDomainEvent
  | ReservationDomainEvent
  | SaleDomainEvent;
