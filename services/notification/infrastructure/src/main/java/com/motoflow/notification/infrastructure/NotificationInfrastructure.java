package com.motoflow.notification.infrastructure;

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
import com.motoflow.notification.application.NotificationPolicies;
import com.motoflow.notification.application.NotificationService;
import com.motoflow.notification.application.Ports.ContactRepository;
import com.motoflow.notification.application.Ports.DomainEventDispatcher;
import com.motoflow.notification.application.Ports.EmailSender;
import com.motoflow.notification.application.Ports.NotificationRepository;
import com.motoflow.notification.application.Ports.UnitOfWork;
import com.motoflow.notification.infrastructure.messaging.Inbox;
import com.motoflow.notification.infrastructure.messaging.RabbitConsumers;
import com.motoflow.notification.infrastructure.messaging.Subscription;
import java.time.Clock;
import java.util.List;
import org.springframework.amqp.core.Declarables;
import org.springframework.amqp.rabbit.connection.ConnectionFactory;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.ComponentScan;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;

/** Arma los casos de uso con sus puertos y registra las colas del servicio. */
@Configuration
@ComponentScan
public class NotificationInfrastructure {
    private static final String SALES = "MotoFlow.Contracts.Sales:";
    private static final String WORKSHOP = "MotoFlow.Contracts.Workshop:";
    private static final String INVENTORY = "MotoFlow.Contracts.Inventory:";

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    @Bean
    NotificationService notificationService(
            ContactRepository contacts,
            NotificationRepository notifications,
            EmailSender email,
            UnitOfWork unitOfWork,
            DomainEventDispatcher events,
            Clock clock) {
        return new NotificationService(contacts, notifications, email, unitOfWork, events, clock);
    }

    @Bean
    NotificationPolicies notificationPolicies(NotificationService notifications) {
        return new NotificationPolicies(notifications);
    }

    /**
     * Colas del servicio. Los nombres son los mismos que usaba la versión .NET, así que al
     * reemplazarla no se pierden mensajes ni quedan colas huérfanas.
     */
    @Bean
    Subscriptions subscriptions(NotificationPolicies p) {
        return new Subscriptions(List.of(
                new Subscription<>("notification-prospect-registered", SALES + "ProspectRegistered", ProspectRegistered.class, p::on),
                new Subscription<>("notification-customer-registered", SALES + "CustomerRegistered", CustomerRegistered.class, p::on),
                new Subscription<>("notification-customer-contact-updated", SALES + "CustomerContactUpdated", CustomerContactUpdated.class, p::on),
                new Subscription<>("notification-quotation-sent", SALES + "QuotationSent", QuotationSent.class, p::onCustomer),
                new Subscription<>("notification-reservation-activated", SALES + "ReservationActivated", ReservationActivated.class, p::onCustomer),
                new Subscription<>("notification-reservation-expired", SALES + "ReservationExpired", ReservationExpired.class, p::onCustomer),
                new Subscription<>("notification-sale-confirmed", SALES + "SaleConfirmed", SaleConfirmed.class, p::onCustomer),
                new Subscription<>("notification-motorcycle-delivered", SALES + "MotorcycleDelivered", MotorcycleDelivered.class, p::onCustomer),
                new Subscription<>("notification-sale-cancelled", SALES + "SaleCancelled", SaleCancelled.class, p::onCustomer),
                new Subscription<>("notification-opportunity-assigned", SALES + "OpportunityAssigned", OpportunityAssigned.class, p::onSeller),
                new Subscription<>("notification-opportunity-follow-up-due", SALES + "OpportunityFollowUpDue", OpportunityFollowUpDue.class, p::onSeller),
                new Subscription<>("notification-seller-reservation-activated", SALES + "ReservationActivated", ReservationActivated.class, p::onSeller),
                new Subscription<>("notification-seller-reservation-expired", SALES + "ReservationExpired", ReservationExpired.class, p::onSeller),
                new Subscription<>("notification-seller-reservation-rejected", SALES + "ReservationRejected", ReservationRejected.class, p::onSeller),
                new Subscription<>("notification-service-order-created", WORKSHOP + "ServiceOrderCreated", ServiceOrderCreated.class, p::onCustomer),
                new Subscription<>("notification-service-order-status-changed", WORKSHOP + "ServiceOrderStatusChanged", ServiceOrderStatusChanged.class, p::onCustomer),
                new Subscription<>("notification-service-completed", WORKSHOP + "ServiceCompleted", ServiceCompleted.class, p::onCustomer),
                new Subscription<>("notification-service-order-delivered", WORKSHOP + "ServiceOrderDelivered", ServiceOrderDelivered.class, p::onCustomer),
                new Subscription<>("notification-service-order-cancelled", WORKSHOP + "ServiceOrderCancelled", ServiceOrderCancelled.class, p::onCustomer),
                new Subscription<>("notification-technician-assigned", WORKSHOP + "TechnicianAssigned", TechnicianAssigned.class, p::onTechnician),
                new Subscription<>("notification-part-reservation-pending", INVENTORY + "PartReservationPending", PartReservationPending.class, p::onStaff),
                new Subscription<>("notification-low-stock-detected", INVENTORY + "LowStockDetected", LowStockDetected.class, p::onStaff)));
    }

    @Bean
    Declarables rabbitTopology(Subscriptions subscriptions) {
        return RabbitConsumers.topology(subscriptions.all());
    }

    @Bean
    RabbitConsumers rabbitConsumers(
            Subscriptions subscriptions,
            ConnectionFactory connectionFactory,
            RabbitTemplate rabbit,
            PlatformTransactionManager transactionManager,
            Inbox inbox) {
        return new RabbitConsumers(subscriptions.all(), connectionFactory, rabbit, transactionManager, inbox);
    }

    /** Todas las colas del servicio. */
    public record Subscriptions(List<Subscription<?>> all) {
    }
}
