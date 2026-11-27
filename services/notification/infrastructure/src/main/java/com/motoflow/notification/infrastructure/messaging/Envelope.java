package com.motoflow.notification.infrastructure.messaging;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.UUID;
import tools.jackson.core.JsonParser;
import tools.jackson.databind.DeserializationContext;
import tools.jackson.databind.DeserializationFeature;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ValueDeserializer;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.module.SimpleModule;

/**
 * Sobre de los mensajes en RabbitMQ. MotoFlow usa el formato de MassTransit porque Identity y
 * Workshop siguen en .NET:
 *
 * <pre>
 * { "messageId": "…", "correlationId": "…", "messageType": ["urn:message:MotoFlow.Contracts.Sales:QuotationSent"],
 *   "message": { "eventId": "…", "occurredAt": "…", "correlationId": "…", "producer": "sales-service", "version": 1, … } }
 * </pre>
 *
 * También acepta un JSON plano (sin sobre), por si algún productor lo envía así.
 */
public record Envelope(UUID messageId, UUID eventId, UUID correlationId, String producer, JsonNode message) {

    static final JsonMapper JSON = JsonMapper.builder()
            .disable(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES)
            .addModule(new SimpleModule().addDeserializer(Instant.class, new LenientInstantDeserializer()))
            .build();

    public static Envelope parse(byte[] body) {
        JsonNode root = JSON.readTree(new String(body, StandardCharsets.UTF_8));
        JsonNode message = root.has("message") && root.get("message").isObject() ? root.get("message") : root;

        UUID eventId = uuid(message, "eventId");
        UUID messageId = uuid(root, "messageId");
        if (eventId == null) {
            eventId = messageId;
        }
        if (messageId == null) {
            messageId = eventId;
        }
        if (eventId == null) {
            throw new IllegalArgumentException("The message has neither eventId nor messageId.");
        }

        UUID correlationId = uuid(message, "correlationId");
        if (correlationId == null || correlationId.equals(new UUID(0, 0))) {
            correlationId = uuid(root, "correlationId");
        }
        String producer = message.has("producer") ? message.get("producer").asString() : null;
        return new Envelope(messageId, eventId, correlationId, producer, message);
    }

    public <T> T payload(Class<T> type) {
        return JSON.treeToValue(message, type);
    }

    private static UUID uuid(JsonNode node, String field) {
        JsonNode value = node.get(field);
        if (value == null || value.isNull() || value.asString().isBlank()) {
            return null;
        }
        return UUID.fromString(value.asString());
    }

    /** .NET puede mandar fechas sin zona ("2026-11-07T14:00:00"); se leen como UTC. */
    static final class LenientInstantDeserializer extends ValueDeserializer<Instant> {
        @Override
        public Instant deserialize(JsonParser parser, DeserializationContext context) {
            return parseInstant(parser.getValueAsString());
        }
    }

    static Instant parseInstant(String text) {
        if (text == null || text.isBlank()) {
            return null;
        }
        try {
            return OffsetDateTime.parse(text).toInstant();
        } catch (DateTimeParseException withoutOffset) {
            return LocalDateTime.parse(text).toInstant(ZoneOffset.UTC);
        }
    }
}
