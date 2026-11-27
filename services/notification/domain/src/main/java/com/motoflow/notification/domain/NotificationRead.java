package com.motoflow.notification.domain;

import java.time.Instant;
import java.util.UUID;

/** Lectura de un aviso dirigido a un rol: cada persona del rol lo marca por su cuenta. */
public class NotificationRead extends Entity {
    private UUID notificationId;
    private UUID userId;
    private Instant readAt;

    protected NotificationRead() {
    }

    public NotificationRead(UUID notificationId, UUID userId, Instant readAt) {
        this.notificationId = notificationId;
        this.userId = userId;
        this.readAt = readAt;
    }

    public UUID notificationId() {
        return notificationId;
    }

    public UUID userId() {
        return userId;
    }

    public Instant readAt() {
        return readAt;
    }
}
