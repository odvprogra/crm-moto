package com.motoflow.notification.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class NotificationTest {
    private static final Instant NOW = Instant.parse("2026-11-07T12:00:00Z");
    private static final NotificationContent CONTENT = new NotificationContent("Asunto", "Mensaje");

    private static Contact contact(String email) {
        var contact = Contact.create(UUID.randomUUID(), NOW);
        contact.update("Lucía Rocha", "70011122", email, NOW);
        return contact;
    }

    @Test
    void an_email_to_a_customer_without_email_is_skipped() {
        var contact = contact(null);

        var notification = Notification.forCustomer(contact.id(), contact, CONTENT, "SaleConfirmed", UUID.randomUUID(), NOW);

        assertEquals(NotificationStatus.SKIPPED, notification.status());
        assertEquals("El cliente no tiene correo registrado.", notification.lastError());
    }

    @Test
    void an_email_to_an_unknown_customer_is_skipped() {
        var notification = Notification.forCustomer(UUID.randomUUID(), null, CONTENT, "SaleConfirmed", UUID.randomUUID(), NOW);

        assertEquals(NotificationStatus.SKIPPED, notification.status());
        assertEquals("No tenemos los datos de contacto del cliente.", notification.lastError());
    }

    @Test
    void an_email_is_marked_failed_after_three_attempts() {
        var contact = contact("lucia@mail.com");
        var notification = Notification.forCustomer(contact.id(), contact, CONTENT, "SaleConfirmed", UUID.randomUUID(), NOW);

        notification.markAttemptFailed("SMTP caído", NOW);
        notification.markAttemptFailed("SMTP caído", NOW);
        assertEquals(NotificationStatus.PENDING, notification.status());

        notification.markAttemptFailed("SMTP caído", NOW);
        assertEquals(NotificationStatus.FAILED, notification.status());
        assertTrue(notification.pullDomainEvents().stream().anyMatch(NotificationFailed.class::isInstance));
    }

    @Test
    void a_sent_email_clears_the_last_error() {
        var contact = contact("lucia@mail.com");
        var notification = Notification.forCustomer(contact.id(), contact, CONTENT, "SaleConfirmed", UUID.randomUUID(), NOW);
        notification.markAttemptFailed("SMTP caído", NOW);

        notification.markSent(NOW);

        assertEquals(NotificationStatus.SENT, notification.status());
        assertEquals(2, notification.attempts());
        assertNull(notification.lastError());
    }

    @Test
    void a_staff_notice_needs_a_user_or_a_role() {
        var exception = assertThrows(DomainException.class,
                () -> Notification.forStaff(null, null, CONTENT, "LowStockDetected", UUID.randomUUID(), NOW));

        assertEquals("notification.recipient_required", exception.code());
    }

    @Test
    void a_staff_notice_is_delivered_right_away() {
        var notification = Notification.forStaff(null, Roles.ADMIN, CONTENT, "LowStockDetected", UUID.randomUUID(), NOW);

        assertEquals(NotificationChannel.IN_APP, notification.channel());
        assertEquals(NotificationStatus.SENT, notification.status());
        assertTrue(notification.isAddressedToRole(Roles.ADMIN));
    }

    @Test
    void only_in_app_notices_can_be_marked_as_read() {
        var contact = contact("lucia@mail.com");
        var email = Notification.forCustomer(contact.id(), contact, CONTENT, "SaleConfirmed", UUID.randomUUID(), NOW);

        var exception = assertThrows(DomainException.class, () -> email.markRead(NOW));

        assertEquals("notification.not_in_app", exception.code());
    }

    @Test
    void a_notice_needs_a_subject() {
        var exception = assertThrows(DomainException.class, () -> Notification.forStaff(
                UUID.randomUUID(), null, new NotificationContent(" ", "Mensaje"), "TechnicianAssigned", UUID.randomUUID(), NOW));

        assertEquals("notification.subject_required", exception.code());
    }

    @Test
    void ids_are_version_7() {
        assertEquals(7, Ids.newId().version());
    }
}
