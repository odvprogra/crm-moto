package com.motoflow.notification.domain;

import java.time.Instant;
import java.util.Objects;
import java.util.UUID;

/** Un aviso: correo al cliente o aviso interno para el personal. */
public class Notification extends AggregateRoot {
    public static final int MAX_ATTEMPTS = 3;

    private NotificationChannel channel;
    private UUID recipientCustomerId;
    private String recipientName;
    private String recipientEmail;
    private UUID targetUserId;
    private String targetRole;
    private String subject = "";
    private String body = "";
    private String eventType = "";
    private UUID sourceEventId;
    private NotificationStatus status;
    private int attempts;
    private String lastError;
    private Instant createdAt;
    private Instant sentAt;
    private Instant readAt;

    protected Notification() {
    }

    public static Notification forCustomer(
            UUID customerId, Contact contact, NotificationContent content, String eventType, UUID sourceEventId, Instant now) {
        var notification = create(NotificationChannel.EMAIL, content, eventType, sourceEventId, now);
        notification.recipientCustomerId = customerId;
        notification.recipientName = contact == null ? null : contact.fullName();
        notification.recipientEmail = contact == null ? null : contact.email();

        if (notification.recipientEmail == null) {
            notification.status = NotificationStatus.SKIPPED;
            notification.lastError = contact == null
                    ? "No tenemos los datos de contacto del cliente."
                    : "El cliente no tiene correo registrado.";
        }
        return notification;
    }

    public static Notification forStaff(
            UUID targetUserId, String targetRole, NotificationContent content, String eventType, UUID sourceEventId, Instant now) {
        if (targetUserId == null && (targetRole == null || targetRole.isBlank())) {
            throw new DomainException("notification.recipient_required", "El aviso interno necesita un usuario o un rol destinatario.");
        }

        var notification = create(NotificationChannel.IN_APP, content, eventType, sourceEventId, now);
        notification.targetUserId = targetUserId;
        notification.targetRole = targetRole;
        notification.status = NotificationStatus.SENT;
        notification.sentAt = now;
        return notification;
    }

    public void markSent(Instant now) {
        attempts++;
        status = NotificationStatus.SENT;
        sentAt = now;
        lastError = null;
        raise(new NotificationSent(id, channel, now));
    }

    public void markAttemptFailed(String error, Instant now) {
        attempts++;
        lastError = truncate(error, 500);
        if (attempts >= MAX_ATTEMPTS) {
            status = NotificationStatus.FAILED;
            raise(new NotificationFailed(id, lastError, now));
        }
    }

    public void markRead(Instant now) {
        if (channel != NotificationChannel.IN_APP) {
            throw new DomainException("notification.not_in_app", "Solo los avisos internos se marcan como leídos.");
        }
        if (readAt == null) {
            readAt = now;
        }
    }

    /** El aviso va dirigido a esta persona en particular. */
    public boolean isAddressedTo(UUID userId) {
        return targetUserId != null && targetUserId.equals(userId);
    }

    /** El aviso va a todo un rol y no a una persona. */
    public boolean isAddressedToRole(String role) {
        return targetUserId == null && targetRole != null && targetRole.equals(role);
    }

    private static Notification create(
            NotificationChannel channel, NotificationContent content, String eventType, UUID sourceEventId, Instant now) {
        var notification = new Notification();
        notification.channel = channel;
        notification.subject = Guard.required(content.subject(), "notification.subject_required", "El aviso necesita un asunto.");
        notification.body = Guard.required(content.body(), "notification.body_required", "El aviso necesita un mensaje.");
        notification.eventType = Objects.requireNonNull(eventType);
        notification.sourceEventId = Objects.requireNonNull(sourceEventId);
        notification.status = NotificationStatus.PENDING;
        notification.createdAt = now;
        return notification;
    }

    private static String truncate(String value, int max) {
        if (value == null) {
            return null;
        }
        return value.length() <= max ? value : value.substring(0, max);
    }

    public NotificationChannel channel() {
        return channel;
    }

    public UUID recipientCustomerId() {
        return recipientCustomerId;
    }

    public String recipientName() {
        return recipientName;
    }

    public String recipientEmail() {
        return recipientEmail;
    }

    public UUID targetUserId() {
        return targetUserId;
    }

    public String targetRole() {
        return targetRole;
    }

    public String subject() {
        return subject;
    }

    public String body() {
        return body;
    }

    public String eventType() {
        return eventType;
    }

    public UUID sourceEventId() {
        return sourceEventId;
    }

    public NotificationStatus status() {
        return status;
    }

    public int attempts() {
        return attempts;
    }

    public String lastError() {
        return lastError;
    }

    public Instant createdAt() {
        return createdAt;
    }

    public Instant sentAt() {
        return sentAt;
    }

    public Instant readAt() {
        return readAt;
    }
}
