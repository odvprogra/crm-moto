package com.motoflow.notification.application;

import com.motoflow.notification.application.Paging.PageRequest;
import com.motoflow.notification.application.Paging.PagedList;
import com.motoflow.notification.domain.Contact;
import com.motoflow.notification.domain.DomainEvent;
import com.motoflow.notification.domain.Notification;
import com.motoflow.notification.domain.NotificationRead;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.function.Supplier;

/** Puertos que implementa Infrastructure. */
public final class Ports {
    private Ports() {
    }

    public interface ContactRepository {
        Optional<Contact> get(UUID id);

        void add(Contact contact);
    }

    public interface NotificationRepository {
        Optional<Notification> get(UUID id);

        List<Notification> listPendingEmails(int limit);

        boolean hasRead(UUID notificationId, UUID userId);

        void add(Notification notification);

        void addRead(NotificationRead read);
    }

    public interface EmailSender {
        void send(String toEmail, String toName, String subject, String body) throws Exception;
    }

    /** Ejecuta un trabajo dentro de una transacción; si ya hay una abierta, se suma a ella. */
    public interface UnitOfWork {
        <T> T execute(Supplier<T> work);

        default void run(Runnable work) {
            execute(() -> {
                work.run();
                return null;
            });
        }
    }

    public interface DomainEventDispatcher {
        void dispatch(List<DomainEvent> events);
    }

    /** Lecturas (CQRS ligero): SQL directo que devuelve DTOs. */
    public interface NotificationQueries {
        PagedList<NotificationDto> listMine(PageRequest page, UUID userId, List<String> roles, boolean unreadOnly);

        PagedList<NotificationDto> listSent(PageRequest page, String channel, String status, UUID customerId);
    }

    public record NotificationDto(
            UUID id,
            String channel,
            String recipientName,
            String recipientEmail,
            UUID targetUserId,
            String targetRole,
            String subject,
            String body,
            String eventType,
            String status,
            int attempts,
            String lastError,
            Instant createdAt,
            Instant sentAt,
            Instant readAt) {
    }

    /** Quién hace la petición, según el JWT. */
    public record CurrentUser(UUID userId, String name, List<String> roles) {
        public boolean isInRole(String role) {
            return roles.contains(role);
        }
    }
}
