/**
 * Contratos de integración de Sales. Copia de shared/MotoFlow.Contracts (Sales.cs, Motorcycles.cs e
 * Identity.cs); los nombres y campos salen del catálogo de Diagrama_Arquitectura.md §5.
 */
import type { IntegrationMessage } from './shared/application.js';

const SALES = 'MotoFlow.Contracts.Sales:';
const MOTORCYCLES = 'MotoFlow.Contracts.Motorcycles:';
const IDENTITY = 'MotoFlow.Contracts.Identity:';

type Payload = Record<string, unknown>;

const event = (name: string, payload: Payload): IntegrationMessage => ({ type: SALES + name, kind: 'event', payload });

const command = (name: string, queue: string, payload: Payload): IntegrationMessage => ({
  type: MOTORCYCLES + name,
  kind: 'command',
  destination: queue,
  payload,
});

/** Colas de los comandos que Sales le envía a Motorcycle (§5.2). */
export const MotorcycleQueues = {
  reserveUnit: 'motorcycle-reserve-unit',
  releaseUnit: 'motorcycle-release-unit',
  markUnitAsSold: 'motorcycle-mark-unit-as-sold',
  deliverUnit: 'motorcycle-deliver-unit',
} as const;

// Eventos que publica Sales

export const SalesEvents = {
  prospectRegistered: (p: { customerId: string; fullName: string; phone: string; email: string | null }) =>
    event('ProspectRegistered', p),
  customerRegistered: (p: { customerId: string; fullName: string; documentId: string; phone: string; email: string | null }) =>
    event('CustomerRegistered', p),
  customerContactUpdated: (p: { customerId: string; fullName: string; phone: string; email: string | null }) =>
    event('CustomerContactUpdated', p),
  opportunityAssigned: (p: { opportunityId: string; number: string; customerName: string; sellerId: string; sellerName: string }) =>
    event('OpportunityAssigned', p),
  opportunityFollowUpDue: (p: {
    opportunityId: string;
    number: string;
    customerId: string;
    customerName: string;
    note: string;
    dueAt: Date;
    sellerId: string;
    sellerName: string;
  }) => event('OpportunityFollowUpDue', p),
  quotationSent: (p: {
    quotationId: string;
    number: string;
    customerId: string;
    motorcycleDescription: string;
    total: number;
    validUntil: Date;
    sellerId: string;
    sellerName: string;
  }) => event('QuotationSent', p),
  reservationActivated: (p: {
    reservationId: string;
    customerId: string;
    unitId: string;
    motorcycleDescription: string;
    expiresAt: Date;
    sellerId: string;
    sellerName: string;
  }) => event('ReservationActivated', p),
  reservationExpired: (p: {
    reservationId: string;
    customerId: string;
    unitId: string;
    motorcycleDescription: string;
    sellerId: string;
    sellerName: string;
  }) => event('ReservationExpired', p),
  reservationRejected: (p: {
    reservationId: string;
    customerId: string;
    unitId: string;
    motorcycleDescription: string;
    reason: string;
    sellerId: string;
    sellerName: string;
  }) => event('ReservationRejected', p),
  saleConfirmed: (p: {
    saleId: string;
    number: string;
    customerId: string;
    unitId: string;
    motorcycleDescription: string;
    total: number;
    sellerId: string;
    sellerName: string;
  }) => event('SaleConfirmed', p),
  motorcycleDelivered: (p: {
    saleId: string;
    number: string;
    customerId: string;
    unitId: string;
    motorcycleDescription: string;
    deliveredAt: Date;
    sellerId: string;
    sellerName: string;
  }) => event('MotorcycleDelivered', p),
  saleCancelled: (p: {
    saleId: string;
    number: string;
    customerId: string;
    unitId: string;
    motorcycleDescription: string;
    reason: string;
    sellerId: string;
    sellerName: string;
  }) => event('SaleCancelled', p),
};

// Comandos que Sales envía a Motorcycle (saga de venta orquestada por Sales)

export const MotorcycleCommands = {
  reserveUnit: (p: { unitId: string; reservationId: string; customerId: string }) =>
    command('ReserveUnit', MotorcycleQueues.reserveUnit, p),
  releaseUnit: (p: { unitId: string; reservationId: string | null; saleId: string | null; reason: string }) =>
    command('ReleaseUnit', MotorcycleQueues.releaseUnit, p),
  markUnitAsSold: (p: { unitId: string; reservationId: string; saleId: string; customerId: string }) =>
    command('MarkUnitAsSold', MotorcycleQueues.markUnitAsSold, p),
  deliverUnit: (p: { unitId: string; saleId: string; customerId: string; customerName: string }) =>
    command('DeliverUnit', MotorcycleQueues.deliverUnit, p),
};

// Lo que consume Sales

export const IncomingMessages = {
  motorcycleReserved: `${MOTORCYCLES}MotorcycleReserved`,
  motorcycleReservationRejected: `${MOTORCYCLES}MotorcycleReservationRejected`,
  motorcycleSold: `${MOTORCYCLES}MotorcycleSold`,
  motorcycleReleased: `${MOTORCYCLES}MotorcycleReleased`,
  ownerAssigned: `${MOTORCYCLES}OwnerAssigned`,
  userRegistered: `${IDENTITY}UserRegistered`,
  userRoleChanged: `${IDENTITY}UserRoleChanged`,
  userDeactivated: `${IDENTITY}UserDeactivated`,
} as const;

export interface MotorcycleReserved {
  unitId: string;
  reservationId: string;
  vin: string | null;
}

export interface MotorcycleReservationRejected {
  unitId: string;
  reservationId: string;
  reason: string;
}

export interface MotorcycleSold {
  unitId: string;
  saleId: string;
  vin: string | null;
}

export interface MotorcycleReleased {
  unitId: string;
  reservationId: string | null;
  saleId: string | null;
}

export interface OwnerAssigned {
  unitId: string;
  saleId: string | null;
}

export interface UserRegistered {
  userId: string;
  fullName: string;
  email: string;
  roles: string[];
}

export interface UserRoleChanged {
  userId: string;
  fullName: string;
  roles: string[];
}

export interface UserDeactivated {
  userId: string;
}
