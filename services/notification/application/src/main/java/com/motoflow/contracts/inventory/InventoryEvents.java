package com.motoflow.contracts.inventory;

import java.math.BigDecimal;
import java.util.UUID;

/** Eventos de integración de Inventory que consume Notification. Copia de shared/MotoFlow.Contracts/Inventory.cs. */
public final class InventoryEvents {
    private InventoryEvents() {
    }

    public record PartReservationPending(
            UUID serviceOrderId, UUID partUsageId, UUID reservationId, UUID partId, String partCode, String partName,
            int quantity, int available, BigDecimal unitPrice) {
    }

    public record LowStockDetected(UUID partId, String partCode, String partName, int available, int minimumStock) {
    }
}
