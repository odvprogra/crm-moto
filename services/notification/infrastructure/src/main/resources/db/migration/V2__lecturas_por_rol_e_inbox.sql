-- Lecturas por persona de los avisos dirigidos a un rol, mensajes más largos, un aviso por evento
-- y destinatario, e inbox propio. Las tablas de MassTransit y EF Core quedan sin uso con el servicio
-- en Java y se eliminan.

CREATE TABLE IF NOT EXISTS notification_reads (
    id              uuid                     NOT NULL,
    notification_id uuid                     NOT NULL,
    user_id         uuid                     NOT NULL,
    read_at         timestamp with time zone NOT NULL,
    CONSTRAINT pk_notification_reads PRIMARY KEY (id)
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_notification_reads_notification_id_user_id ON notification_reads (notification_id, user_id);
CREATE INDEX IF NOT EXISTS ix_notification_reads_user_id ON notification_reads (user_id);

ALTER TABLE notifications ALTER COLUMN body TYPE character varying(4000);

-- Si por una entrega repetida quedó un aviso duplicado, se conserva el más antiguo.
DELETE FROM notifications n
USING notifications older
WHERE n.source_event_id = older.source_event_id
  AND n.event_type = older.event_type
  AND n.channel = older.channel
  AND n.target_role IS NOT DISTINCT FROM older.target_role
  AND n.target_user_id IS NOT DISTINCT FROM older.target_user_id
  AND (n.created_at, n.id) > (older.created_at, older.id);

CREATE UNIQUE INDEX IF NOT EXISTS ix_notifications_source_event_recipient
    ON notifications (source_event_id, event_type, channel, target_role, target_user_id) NULLS NOT DISTINCT;

-- Inbox: cada consumidor registra los mensajes que ya procesó, en la misma transacción que sus cambios.
CREATE TABLE IF NOT EXISTS inbox_messages (
    message_id  uuid                     NOT NULL,
    consumer    character varying(120)   NOT NULL,
    received_at timestamp with time zone NOT NULL,
    CONSTRAINT pk_inbox_messages PRIMARY KEY (message_id, consumer)
);

DROP TABLE IF EXISTS outbox_message;
DROP TABLE IF EXISTS outbox_state;
DROP TABLE IF EXISTS inbox_state;
DROP TABLE IF EXISTS "__EFMigrationsHistory";
