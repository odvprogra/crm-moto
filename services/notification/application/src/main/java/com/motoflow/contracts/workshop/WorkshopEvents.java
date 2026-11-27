package com.motoflow.contracts.workshop;

import java.util.List;
import java.util.UUID;

/** Eventos de integración de Workshop que consume Notification. Copia de shared/MotoFlow.Contracts/Workshop.cs. */
public final class WorkshopEvents {
    private WorkshopEvents() {
    }

    public record ServiceOrderCreated(
            UUID serviceOrderId, String number, UUID motorcycleId, String motorcycleIdentifier, String motorcycleDescription,
            UUID ownerId, String ownerName) {
    }

    public record TechnicianAssigned(UUID serviceOrderId, String number, UUID technicianId, String technicianName) {
    }

    public record ServiceOrderStatusChanged(
            UUID serviceOrderId, String number, UUID ownerId, String motorcycleDescription, String fromStatus, String toStatus) {
    }

    public record UsedPart(UUID partUsageId, int quantityUsed) {
    }

    public record ServiceCompleted(
            UUID serviceOrderId, String number, UUID ownerId, String motorcycleDescription, List<UsedPart> parts) {
    }

    public record ServiceOrderDelivered(UUID serviceOrderId, String number, UUID ownerId, String motorcycleDescription) {
    }

    public record ServiceOrderCancelled(
            UUID serviceOrderId, String number, UUID ownerId, String motorcycleDescription, String reason) {
    }
}
