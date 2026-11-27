package com.motoflow.notification.domain;

import java.time.Instant;
import java.util.UUID;

public record NotificationSent(UUID notificationId, NotificationChannel channel, Instant occurredAt) implements DomainEvent {
}
