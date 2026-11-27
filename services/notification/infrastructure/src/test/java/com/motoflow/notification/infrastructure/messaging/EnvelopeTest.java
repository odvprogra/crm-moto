package com.motoflow.notification.infrastructure.messaging;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.motoflow.contracts.sales.SalesEvents.QuotationSent;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class EnvelopeTest {

    /** Mensaje tal como lo publica MassTransit desde un servicio .NET. */
    private static final String MASS_TRANSIT = """
            {
              "messageId": "0196f0a0-0000-7000-8000-000000000001",
              "correlationId": "0196f0a0-0000-7000-8000-0000000000cc",
              "conversationId": "0196f0a0-0000-7000-8000-0000000000dd",
              "sourceAddress": "rabbitmq://rabbitmq/sales",
              "destinationAddress": "rabbitmq://rabbitmq/MotoFlow.Contracts.Sales:QuotationSent",
              "messageType": ["urn:message:MotoFlow.Contracts.Sales:QuotationSent", "urn:message:MotoFlow.Contracts:IntegrationEvent"],
              "message": {
                "quotationId": "0196f0a0-0000-7000-8000-0000000000aa",
                "number": "COT-000017",
                "customerId": "0196f0a0-0000-7000-8000-0000000000bb",
                "motorcycleDescription": "Honda CB190R 2026",
                "total": 18500.00,
                "validUntil": "2026-11-20T15:00:00.1234567Z",
                "sellerId": "0196f0a0-0000-7000-8000-0000000000ee",
                "sellerName": "Ana Vendedora",
                "eventId": "0196f0a0-0000-7000-8000-000000000001",
                "occurredAt": "2026-11-07T14:00:00Z",
                "correlationId": "0196f0a0-0000-7000-8000-0000000000cc",
                "producer": "sales",
                "version": 1
              },
              "sentTime": "2026-11-07T14:00:00.5Z",
              "headers": {},
              "host": {"machineName": "sales"}
            }
            """;

    @Test
    void reads_a_mass_transit_envelope() {
        var envelope = Envelope.parse(MASS_TRANSIT.getBytes(StandardCharsets.UTF_8));

        assertEquals(UUID.fromString("0196f0a0-0000-7000-8000-000000000001"), envelope.eventId());
        assertEquals(UUID.fromString("0196f0a0-0000-7000-8000-0000000000cc"), envelope.correlationId());
        assertEquals("sales", envelope.producer());

        var quotation = envelope.payload(QuotationSent.class);
        assertEquals("COT-000017", quotation.number());
        assertEquals(0, new BigDecimal("18500").compareTo(quotation.total()));
        assertEquals(Instant.parse("2026-11-20T15:00:00.1234567Z"), quotation.validUntil());
    }

    @Test
    void reads_a_plain_message_without_envelope() {
        var plain = """
                {"eventId": "0196f0a0-0000-7000-8000-000000000009", "number": "COT-1", "validUntil": "2026-11-20T15:00:00",
                 "total": 10, "customerId": "0196f0a0-0000-7000-8000-0000000000bb"}
                """;

        var envelope = Envelope.parse(plain.getBytes(StandardCharsets.UTF_8));

        assertEquals(UUID.fromString("0196f0a0-0000-7000-8000-000000000009"), envelope.eventId());
        assertEquals(Instant.parse("2026-11-20T15:00:00Z"), envelope.payload(QuotationSent.class).validUntil());
    }
}
