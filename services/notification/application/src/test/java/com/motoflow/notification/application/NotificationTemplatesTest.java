package com.motoflow.notification.application;

import static org.junit.jupiter.api.Assertions.assertEquals;

import com.motoflow.contracts.sales.SalesEvents.QuotationSent;
import com.motoflow.contracts.workshop.WorkshopEvents.ServiceOrderStatusChanged;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.api.Test;

class NotificationTemplatesTest {

    @ParameterizedTest
    @CsvSource({
            "in_progress, true",
            "waiting_for_parts, true",
            "ready, false",
            "delivered, false",
    })
    void only_intermediate_status_changes_produce_an_email(String status, boolean expected) {
        var change = new ServiceOrderStatusChanged(
                UUID.randomUUID(), "OS-000001", UUID.randomUUID(), "Kawasaki Ninja 400 2026", "diagnosis", status);

        assertEquals(expected, NotificationTemplates.forCustomer(change).isPresent());
    }

    /** Los valores esperados son la salida de .NET con la cultura es-BO. */
    @ParameterizedTest
    @CsvSource(delimiter = '|', value = {
            "12345.5    | Bs12.345,50",
            "0          | Bs0,00",
            "1234567.891| Bs1.234.567,89",
            "99.995     | Bs100,00",
            "-50        | -Bs50,00",
    })
    void money_matches_the_dotnet_format(String amount, String expected) {
        assertEquals(expected, NotificationTemplates.money(new BigDecimal(amount.trim())));
    }

    @Test
    void dates_are_shown_in_bolivia_time() {
        var utc = Instant.parse("2026-11-07T02:05:00Z");

        assertEquals("6 de noviembre de 2026", NotificationTemplates.date(utc));
        assertEquals("6 de noviembre a las 22:05", NotificationTemplates.dateAndTime(utc));
    }

    @Test
    void the_quotation_email_has_total_validity_and_seller() {
        var quotation = new QuotationSent(
                UUID.randomUUID(), "COT-000017", UUID.randomUUID(), "Honda CB190R 2026", new BigDecimal("18500.00"),
                Instant.parse("2026-11-20T15:00:00Z"), UUID.randomUUID(), "Ana Vendedora");

        var content = NotificationTemplates.forCustomer(quotation);

        assertEquals("Tu cotización COT-000017 de MotoFlow", content.subject());
        assertEquals(
                "Te enviamos la cotización COT-000017 por Honda CB190R 2026. Total: Bs18.500,00. Es válida hasta el "
                        + "20 de noviembre de 2026. Tu asesor es Ana Vendedora.",
                content.body());
    }
}
