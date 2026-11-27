package com.motoflow.notification.infrastructure.messaging;

import java.util.UUID;
import java.util.function.BiConsumer;

/**
 * Una cola del servicio suscrita a un tipo de mensaje.
 *
 * @param queue       cola propia, por ejemplo "notification-quotation-sent"
 * @param messageType exchange del mensaje, por ejemplo "MotoFlow.Contracts.Sales:QuotationSent"
 * @param type        record que representa el contenido del mensaje
 * @param handler     política que se ejecuta con el contenido y el eventId original
 */
public record Subscription<T>(String queue, String messageType, Class<T> type, BiConsumer<T, UUID> handler) {

    public void handle(Envelope envelope) {
        handler.accept(envelope.payload(type), envelope.eventId());
    }

    public String errorQueue() {
        return queue + "_error";
    }
}
