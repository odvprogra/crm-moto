package com.motoflow.notification.domain;

import java.time.Instant;
import java.util.UUID;

public record NotificationFailed(UUID notificationId, String error, Instant occurredAt) implements DomainEvent {
}
