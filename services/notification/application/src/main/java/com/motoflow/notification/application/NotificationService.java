package com.motoflow.notification.application;

import com.motoflow.notification.application.Ports.ContactRepository;
import com.motoflow.notification.application.Ports.CurrentUser;
import com.motoflow.notification.application.Ports.DomainEventDispatcher;
import com.motoflow.notification.application.Ports.EmailSender;
import com.motoflow.notification.application.Ports.NotificationRepository;
import com.motoflow.notification.application.Ports.UnitOfWork;
import com.motoflow.notification.domain.Contact;
import com.motoflow.notification.domain.DomainException;
import com.motoflow.notification.domain.Notification;
import com.motoflow.notification.domain.NotificationChannel;
import com.motoflow.notification.domain.NotificationContent;
import com.motoflow.notification.domain.NotificationRead;
import java.time.Clock;
import java.time.Instant;
import java.util.UUID;

/** Casos de uso de escritura de Notification. */
public class NotificationService {
    private final ContactRepository contacts;
    private final NotificationRepository notifications;
    private final EmailSender email;
    private final UnitOfWork unitOfWork;
    private final DomainEventDispatcher events;
    private final Clock clock;

    public NotificationService(
            ContactRepository contacts,
            NotificationRepository notifications,
            EmailSender email,
            UnitOfWork unitOfWork,
            DomainEventDispatcher events,
            Clock clock) {
        this.contacts = contacts;
        this.notifications = notifications;
        this.email = email;
        this.unitOfWork = unitOfWork;
        this.events = events;
        this.clock = clock;
    }

    private Instant now() {
        return clock.instant();
    }

    public void upsertContact(UUID customerId, String fullName, String phone, String emailAddress) {
        unitOfWork.run(() -> {
            var contact = contacts.get(customerId).orElseGet(() -> {
                var created = Contact.create(customerId, now());
                contacts.add(created);
                return created;
            });
            contact.update(fullName, phone, emailAddress, now());
        });
    }

    public void notifyCustomer(UUID customerId, NotificationContent content, String eventType, UUID sourceEventId) {
        unitOfWork.run(() -> {
            var contact = contacts.get(customerId)
                    .orElseThrow(() -> new IllegalStateException("Contact " + customerId + " has not been synchronized yet."));
            notifications.add(Notification.forCustomer(customerId, contact, content, eventType, sourceEventId, now()));
        });
    }

    public void notifyStaff(UUID targetUserId, String targetRole, NotificationContent content, String eventType, UUID sourceEventId) {
        unitOfWork.run(() ->
                notifications.add(Notification.forStaff(targetUserId, targetRole, content, eventType, sourceEventId, now())));
    }

    /** Envía los correos pendientes. Devuelve cuántos procesó. */
    public int dispatchPendingEmails(int batchSize) {
        return unitOfWork.execute(() -> {
            var pending = notifications.listPendingEmails(batchSize);
            for (var notification : pending) {
                try {
                    email.send(
                            nullToEmpty(notification.recipientEmail()), nullToEmpty(notification.recipientName()),
                            notification.subject(), notification.body());
                    notification.markSent(now());
                } catch (Exception exception) {
                    notification.markAttemptFailed(exception.getMessage(), now());
                }
                events.dispatch(notification.pullDomainEvents());
            }
            return pending.size();
        });
    }

    public void markRead(UUID notificationId, CurrentUser user) {
        unitOfWork.run(() -> {
            var notification = notifications.get(notificationId)
                    .orElseThrow(() -> new AppException.NotFound("notification.not_found", "El aviso no existe."));

            boolean isDirectUser = notification.isAddressedTo(user.userId());
            boolean isRoleRecipient = user.roles().stream().anyMatch(notification::isAddressedToRole);
            if (!isDirectUser && !isRoleRecipient) {
                throw new AppException.Forbidden("notification.not_yours", "Este aviso no está dirigido a ti.");
            }

            if (isDirectUser) {
                notification.markRead(now());
            } else if (notification.channel() != NotificationChannel.IN_APP) {
                throw new DomainException("notification.not_in_app", "Solo los avisos internos se marcan como leídos.");
            } else if (!notifications.hasRead(notification.id(), user.userId())) {
                notifications.addRead(new NotificationRead(notification.id(), user.userId(), now()));
            }
        });
    }

    private static String nullToEmpty(String value) {
        return value == null ? "" : value;
    }
}
