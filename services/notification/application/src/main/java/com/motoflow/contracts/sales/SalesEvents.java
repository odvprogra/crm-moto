package com.motoflow.contracts.sales;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Eventos de integración que publica Sales y que Notification consume. Copia de
 * shared/MotoFlow.Contracts/Sales.cs: los nombres y campos salen del catálogo de
 * Diagrama_Arquitectura.md §5. Los metadatos del sobre (eventId, correlationId...) viajan aparte.
 */
public final class SalesEvents {
    private SalesEvents() {
    }

    public record ProspectRegistered(UUID customerId, String fullName, String phone, String email) {
    }

    public record CustomerRegistered(UUID customerId, String fullName, String documentId, String phone, String email) {
    }

    public record CustomerContactUpdated(UUID customerId, String fullName, String phone, String email) {
    }

    public record OpportunityAssigned(UUID opportunityId, String number, String customerName, UUID sellerId, String sellerName) {
    }

    public record OpportunityFollowUpDue(
            UUID opportunityId, String number, UUID customerId, String customerName, String note, Instant dueAt,
            UUID sellerId, String sellerName) {
    }

    public record QuotationSent(
            UUID quotationId, String number, UUID customerId, String motorcycleDescription, BigDecimal total,
            Instant validUntil, UUID sellerId, String sellerName) {
    }

    public record ReservationActivated(
            UUID reservationId, UUID customerId, UUID unitId, String motorcycleDescription, Instant expiresAt,
            UUID sellerId, String sellerName) {
    }

    public record ReservationExpired(
            UUID reservationId, UUID customerId, UUID unitId, String motorcycleDescription, UUID sellerId, String sellerName) {
    }

    public record ReservationRejected(
            UUID reservationId, UUID customerId, UUID unitId, String motorcycleDescription, String reason,
            UUID sellerId, String sellerName) {
    }

    public record SaleConfirmed(
            UUID saleId, String number, UUID customerId, UUID unitId, String motorcycleDescription, BigDecimal total,
            UUID sellerId, String sellerName) {
    }

    public record MotorcycleDelivered(
            UUID saleId, String number, UUID customerId, UUID unitId, String motorcycleDescription, Instant deliveredAt,
            UUID sellerId, String sellerName) {
    }

    public record SaleCancelled(
            UUID saleId, String number, UUID customerId, UUID unitId, String motorcycleDescription, String reason,
            UUID sellerId, String sellerName) {
    }
}
