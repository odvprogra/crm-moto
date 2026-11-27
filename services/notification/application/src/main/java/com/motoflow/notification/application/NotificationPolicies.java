package com.motoflow.notification.application;

import com.motoflow.contracts.inventory.InventoryEvents.LowStockDetected;
import com.motoflow.contracts.inventory.InventoryEvents.PartReservationPending;
import com.motoflow.contracts.sales.SalesEvents.CustomerContactUpdated;
import com.motoflow.contracts.sales.SalesEvents.CustomerRegistered;
import com.motoflow.contracts.sales.SalesEvents.MotorcycleDelivered;
import com.motoflow.contracts.sales.SalesEvents.OpportunityAssigned;
import com.motoflow.contracts.sales.SalesEvents.OpportunityFollowUpDue;
import com.motoflow.contracts.sales.SalesEvents.ProspectRegistered;
import com.motoflow.contracts.sales.SalesEvents.QuotationSent;
import com.motoflow.contracts.sales.SalesEvents.ReservationActivated;
import com.motoflow.contracts.sales.SalesEvents.ReservationExpired;
import com.motoflow.contracts.sales.SalesEvents.ReservationRejected;
import com.motoflow.contracts.sales.SalesEvents.SaleCancelled;
import com.motoflow.contracts.sales.SalesEvents.SaleConfirmed;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceCompleted;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderCancelled;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderCreated;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderDelivered;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderStatusChanged;
import com.motoflow.contracts.workshop.WorkshopEvents.TechnicianAssigned;
import com.motoflow.notification.domain.Roles;
import java.util.UUID;

/**
 * Políticas "cuando pasa X, avisar a Y" (Event_Storming.md). Cada método atiende un evento de
 * integración ya leído del sobre; eventId es el identificador del mensaje original.
 */
public class NotificationPolicies {
    private static final UUID NO_SELLER = new UUID(0, 0);

    private final NotificationService notifications;

    public NotificationPolicies(NotificationService notifications) {
        this.notifications = notifications;
    }

    // Copia de contacto del cliente

    public void on(ProspectRegistered e, UUID eventId) {
        notifications.upsertContact(e.customerId(), e.fullName(), e.phone(), e.email());
    }

    public void on(CustomerRegistered e, UUID eventId) {
        notifications.upsertContact(e.customerId(), e.fullName(), e.phone(), e.email());
    }

    public void on(CustomerContactUpdated e, UUID eventId) {
        notifications.upsertContact(e.customerId(), e.fullName(), e.phone(), e.email());
    }

    // Correos al cliente por la venta

    public void onCustomer(QuotationSent e, UUID eventId) {
        notifications.notifyCustomer(e.customerId(), NotificationTemplates.forCustomer(e), "QuotationSent", eventId);
    }

    public void onCustomer(ReservationActivated e, UUID eventId) {
        notifications.notifyCustomer(e.customerId(), NotificationTemplates.forCustomer(e), "ReservationActivated", eventId);
    }

    public void onCustomer(ReservationExpired e, UUID eventId) {
        notifications.notifyCustomer(e.customerId(), NotificationTemplates.forCustomer(e), "ReservationExpired", eventId);
    }

    public void onCustomer(SaleConfirmed e, UUID eventId) {
        notifications.notifyCustomer(e.customerId(), NotificationTemplates.forCustomer(e), "SaleConfirmed", eventId);
    }

    public void onCustomer(MotorcycleDelivered e, UUID eventId) {
        notifications.notifyCustomer(e.customerId(), NotificationTemplates.forCustomer(e), "MotorcycleDelivered", eventId);
    }

    public void onCustomer(SaleCancelled e, UUID eventId) {
        notifications.notifyCustomer(e.customerId(), NotificationTemplates.forCustomer(e), "SaleCancelled", eventId);
    }

    // Avisos internos al vendedor

    public void onSeller(OpportunityAssigned e, UUID eventId) {
        notifications.notifyStaff(e.sellerId(), null, NotificationTemplates.forSeller(e), "OpportunityAssigned", eventId);
    }

    public void onSeller(OpportunityFollowUpDue e, UUID eventId) {
        if (hasSeller(e.sellerId())) {
            notifications.notifyStaff(e.sellerId(), null, NotificationTemplates.forSeller(e), "OpportunityFollowUpDue", eventId);
        }
    }

    public void onSeller(ReservationActivated e, UUID eventId) {
        if (hasSeller(e.sellerId())) {
            notifications.notifyStaff(e.sellerId(), null, NotificationTemplates.forSeller(e), "ReservationActivated", eventId);
        }
    }

    public void onSeller(ReservationExpired e, UUID eventId) {
        if (hasSeller(e.sellerId())) {
            notifications.notifyStaff(e.sellerId(), null, NotificationTemplates.forSeller(e), "ReservationExpired", eventId);
        }
    }

    public void onSeller(ReservationRejected e, UUID eventId) {
        if (hasSeller(e.sellerId())) {
            notifications.notifyStaff(e.sellerId(), null, NotificationTemplates.forSeller(e), "ReservationRejected", eventId);
        }
    }

    // Correos al cliente por el taller

    public void onCustomer(ServiceOrderCreated e, UUID eventId) {
        notifications.notifyCustomer(e.ownerId(), NotificationTemplates.forCustomer(e), "ServiceOrderCreated", eventId);
    }

    public void onCustomer(ServiceOrderStatusChanged e, UUID eventId) {
        NotificationTemplates.forCustomer(e).ifPresent(content ->
                notifications.notifyCustomer(e.ownerId(), content, "ServiceOrderStatusChanged", eventId));
    }

    public void onCustomer(ServiceCompleted e, UUID eventId) {
        notifications.notifyCustomer(e.ownerId(), NotificationTemplates.forCustomer(e), "ServiceCompleted", eventId);
    }

    public void onCustomer(ServiceOrderDelivered e, UUID eventId) {
        notifications.notifyCustomer(e.ownerId(), NotificationTemplates.forCustomer(e), "ServiceOrderDelivered", eventId);
    }

    public void onCustomer(ServiceOrderCancelled e, UUID eventId) {
        notifications.notifyCustomer(e.ownerId(), NotificationTemplates.forCustomer(e), "ServiceOrderCancelled", eventId);
    }

    // Avisos internos del taller y del inventario

    public void onTechnician(TechnicianAssigned e, UUID eventId) {
        notifications.notifyStaff(e.technicianId(), null, NotificationTemplates.forTechnician(e), "TechnicianAssigned", eventId);
    }

    public void onStaff(PartReservationPending e, UUID eventId) {
        notifications.notifyStaff(null, Roles.WORKSHOP_MANAGER, NotificationTemplates.forStaff(e), "PartReservationPending", eventId);
    }

    public void onStaff(LowStockDetected e, UUID eventId) {
        for (var role : new String[] {Roles.ADMIN, Roles.WORKSHOP_MANAGER}) {
            notifications.notifyStaff(null, role, NotificationTemplates.forStaff(e), "LowStockDetected", eventId);
        }
    }

    private static boolean hasSeller(UUID sellerId) {
        return sellerId != null && !NO_SELLER.equals(sellerId);
    }
}
