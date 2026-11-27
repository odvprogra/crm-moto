package com.motoflow.notification.infrastructure.messaging;

import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/** Inbox: un mensaje repetido no se aplica dos veces. Se usa dentro de la transacción del consumidor. */
@Component
public class Inbox {
    private final JdbcTemplate jdbc;

    public Inbox(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Registra el mensaje. Devuelve false si este consumidor ya lo había procesado. */
    public boolean tryRecord(UUID messageId, String consumer) {
        int inserted = jdbc.update(
                "INSERT INTO inbox_messages (message_id, consumer, received_at) VALUES (?, ?, now()) ON CONFLICT DO NOTHING",
                messageId, consumer);
        return inserted == 1;
    }
}
