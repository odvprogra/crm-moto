import type { SalesDomainEvent } from '../domain/events.js';
import { Reservation } from '../domain/reservations.js';
import type { DomainEvent } from '../domain/shared/domain.js';
import { MotorcycleCommands, SalesEvents } from './contracts.js';
import { SalesErrors } from './customers.js';
import type { OpportunityRepository, QuotationRepository, ReservationRepository } from './ports.js';
import type { Clock, IntegrationMessage } from './shared/application.js';

/**
 * Políticas dentro del servicio (Event_Storming.md): reaccionan a eventos de dominio en la misma
 * transacción que los produjo.
 */
export class SalesPolicies {
  constructor(
    private readonly quotations: QuotationRepository,
    private readonly reservations: ReservationRepository,
    private readonly opportunities: OpportunityRepository,
    private readonly clock: Clock,
  ) {}

  async handle(domainEvent: DomainEvent): Promise<void> {
    const e = domainEvent as SalesDomainEvent;
    switch (e.type) {
      // Al aceptar una cotización se pide la reserva de la unidad (R4).
      case 'QuotationAccepted': {
        const quotation = await this.quotations.get(e.quotationId);
        if (!quotation) {
          throw SalesErrors.quotationNotFound();
        }
        const reservation = Reservation.request(quotation, this.clock.now());
        this.reservations.add(reservation);
        quotation.attachReservation(reservation.id);
        return;
      }
      // La primera cotización pasa la oportunidad a COTIZADA (R32).
      case 'QuotationCreated': {
        if (e.opportunityId) {
          const opportunity = await this.opportunities.get(e.opportunityId);
          opportunity?.recordQuotation(this.clock.now());
        }
        return;
      }
      // Confirmar la venta gana la oportunidad; cancelarla la reabre en negociación (R34).
      case 'SaleConfirmed': {
        if (e.opportunityId) {
          const opportunity = await this.opportunities.get(e.opportunityId);
          opportunity?.markWon(e.saleId, this.clock.now());
        }
        return;
      }
      case 'SaleCancelled': {
        if (e.opportunityId) {
          const opportunity = await this.opportunities.get(e.opportunityId);
          opportunity?.reopenAfterSaleCancelled(e.saleId, this.clock.now());
        }
        return;
      }
      default:
        return;
    }
  }
}

/** Traductor de eventos de dominio a eventos y comandos de integración (SalesIntegrationEvents en .NET). */
export function toIntegrationMessages(domainEvent: DomainEvent): IntegrationMessage[] {
  const e = domainEvent as SalesDomainEvent;
  switch (e.type) {
    case 'ProspectRegistered':
      return [SalesEvents.prospectRegistered({ customerId: e.customerId, fullName: e.fullName, phone: e.phone, email: e.email })];
    case 'CustomerRegistered':
      return [
        SalesEvents.customerRegistered({
          customerId: e.customerId,
          fullName: e.fullName,
          documentId: e.documentId,
          phone: e.phone,
          email: e.email,
        }),
      ];
    case 'CustomerContactUpdated':
      return [SalesEvents.customerContactUpdated({ customerId: e.customerId, fullName: e.fullName, phone: e.phone, email: e.email })];
    // El aviso de oportunidad asignada sale solo si la deja a cargo de otra persona.
    case 'OpportunityOpened':
      return e.seller.id === e.openedById
        ? []
        : [
            SalesEvents.opportunityAssigned({
              opportunityId: e.opportunityId,
              number: e.number,
              customerName: e.customerName,
              sellerId: e.seller.id,
              sellerName: e.seller.name,
            }),
          ];
    case 'OpportunitySellerReassigned':
      return e.seller.id === e.reassignedById
        ? []
        : [
            SalesEvents.opportunityAssigned({
              opportunityId: e.opportunityId,
              number: e.number,
              customerName: e.customerName,
              sellerId: e.seller.id,
              sellerName: e.seller.name,
            }),
          ];
    case 'OpportunityFollowUpDue':
      return [
        SalesEvents.opportunityFollowUpDue({
          opportunityId: e.opportunityId,
          number: e.number,
          customerId: e.customerId,
          customerName: e.customerName,
          note: e.note,
          dueAt: e.dueAt,
          sellerId: e.seller.id,
          sellerName: e.seller.name,
        }),
      ];
    case 'QuotationSent':
      return [
        SalesEvents.quotationSent({
          quotationId: e.quotationId,
          number: e.number,
          customerId: e.customerId,
          motorcycleDescription: e.motorcycleDescription,
          total: e.total,
          validUntil: e.validUntil,
          sellerId: e.seller.id,
          sellerName: e.seller.name,
        }),
      ];
    case 'ReservationRequested':
      return [MotorcycleCommands.reserveUnit({ unitId: e.unitId, reservationId: e.reservationId, customerId: e.customerId })];
    case 'ReservationActivated':
      return [
        SalesEvents.reservationActivated({
          reservationId: e.reservationId,
          customerId: e.customerId,
          unitId: e.unitId,
          motorcycleDescription: e.motorcycleDescription,
          expiresAt: e.expiresAt,
          sellerId: e.seller.id,
          sellerName: e.seller.name,
        }),
      ];
    case 'ReservationExpired':
      return [
        SalesEvents.reservationExpired({
          reservationId: e.reservationId,
          customerId: e.customerId,
          unitId: e.unitId,
          motorcycleDescription: e.motorcycleDescription,
          sellerId: e.seller.id,
          sellerName: e.seller.name,
        }),
        MotorcycleCommands.releaseUnit({ unitId: e.unitId, reservationId: e.reservationId, saleId: null, reason: 'Reserva vencida' }),
      ];
    case 'ReservationRejected':
      return [
        SalesEvents.reservationRejected({
          reservationId: e.reservationId,
          customerId: e.customerId,
          unitId: e.unitId,
          motorcycleDescription: e.motorcycleDescription,
          reason: e.reason,
          sellerId: e.seller.id,
          sellerName: e.seller.name,
        }),
      ];
    case 'ReservationCancelled':
      return [MotorcycleCommands.releaseUnit({ unitId: e.unitId, reservationId: e.reservationId, saleId: null, reason: e.reason })];
    case 'SaleConfirmed':
      return [
        SalesEvents.saleConfirmed({
          saleId: e.saleId,
          number: e.number,
          customerId: e.customerId,
          unitId: e.unitId,
          motorcycleDescription: e.motorcycleDescription,
          total: e.total,
          sellerId: e.seller.id,
          sellerName: e.seller.name,
        }),
        MotorcycleCommands.markUnitAsSold({ unitId: e.unitId, reservationId: e.reservationId, saleId: e.saleId, customerId: e.customerId }),
      ];
    case 'MotorcycleDelivered':
      return [
        SalesEvents.motorcycleDelivered({
          saleId: e.saleId,
          number: e.number,
          customerId: e.customerId,
          unitId: e.unitId,
          motorcycleDescription: e.motorcycleDescription,
          deliveredAt: e.deliveredAt,
          sellerId: e.seller.id,
          sellerName: e.seller.name,
        }),
        MotorcycleCommands.deliverUnit({ unitId: e.unitId, saleId: e.saleId, customerId: e.customerId, customerName: e.customerName }),
      ];
    case 'SaleCancelled':
      return [
        SalesEvents.saleCancelled({
          saleId: e.saleId,
          number: e.number,
          customerId: e.customerId,
          unitId: e.unitId,
          motorcycleDescription: e.motorcycleDescription,
          reason: e.reason,
          sellerId: e.seller.id,
          sellerName: e.seller.name,
        }),
        MotorcycleCommands.releaseUnit({ unitId: e.unitId, reservationId: null, saleId: e.saleId, reason: e.reason }),
      ];
    default:
      return [];
  }
}
