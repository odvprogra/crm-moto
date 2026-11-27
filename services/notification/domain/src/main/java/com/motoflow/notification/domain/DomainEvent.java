package com.motoflow.notification.domain;

import java.time.Instant;

/** Algo relevante que pasó dentro del servicio. No sale por RabbitMQ. */
public interface DomainEvent {
    Instant occurredAt();
}
