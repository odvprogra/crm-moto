/**
 * Contratos de integración que usa Inventory. Copia de shared/MotoFlow.Contracts (Inventory.cs y
 * Workshop.cs); los nombres y campos salen del catálogo de Diagrama_Arquitectura.md §5.
 */
import type { IntegrationMessage } from './shared/application.js';

const INVENTORY = 'MotoFlow.Contracts.Inventory:';
const WORKSHOP = 'MotoFlow.Contracts.Workshop:';

// Lo que publica Inventory

const event = (name: string, payload: Record<string, unknown>): IntegrationMessage => ({
  type: INVENTORY + name,
  kind: 'event',
  payload,
});

export const InventoryEvents = {
  partReserved: (p: {
    serviceOrderId: string;
    partUsageId: string;
    reservationId: string;
    partId: string;
    partCode: string;
    partName: string;
    quantity: number;
    unitPrice: number;
  }) => event('PartReserved', p),

  partReservationPending: (p: {
    serviceOrderId: string;
    partUsageId: string;
    reservationId: string;
    partId: string;
    partCode: string;
    partName: string;
    quantity: number;
    available: number;
    unitPrice: number;
  }) => event('PartReservationPending', p),

  partConsumed: (p: { serviceOrderId: string; partUsageId: string; reservationId: string; partId: string; quantity: number }) =>
    event('PartConsumed', p),

  partReservationReleased: (p: {
    serviceOrderId: string;
    partUsageId: string;
    reservationId: string;
    partId: string;
    quantity: number;
  }) => event('PartReservationReleased', p),

  lowStockDetected: (p: { partId: string; partCode: string; partName: string; available: number; minimumStock: number }) =>
    event('LowStockDetected', p),
};

// Lo que consume Inventory (publica Workshop)

export const WorkshopMessages = {
  partRequested: `${WORKSHOP}PartRequested`,
  serviceCompleted: `${WORKSHOP}ServiceCompleted`,
  serviceOrderCancelled: `${WORKSHOP}ServiceOrderCancelled`,
} as const;

export interface PartRequested {
  serviceOrderId: string;
  partUsageId: string;
  partId: string;
  quantity: number;
}

export interface ServiceCompleted {
  serviceOrderId: string;
  number: string;
  ownerId: string;
  motorcycleDescription: string;
  parts: { partUsageId: string; quantityUsed: number }[];
}

export interface ServiceOrderCancelled {
  serviceOrderId: string;
  number: string;
  ownerId: string;
  motorcycleDescription: string;
  reason: string;
}
