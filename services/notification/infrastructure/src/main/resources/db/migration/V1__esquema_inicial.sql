-- Esquema inicial de notification_db. Es el mismo que creó la versión .NET (EF Core), por eso usa
-- IF NOT EXISTS: en una base que ya existía no cambia nada y en una base vacía la crea.

CREATE TABLE IF NOT EXISTS contacts_ref (
    id         uuid                     NOT NULL,
    full_name  character varying(120)   NOT NULL,
    email      character varying(160),
    phone      character varying(20)    NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT pk_contacts_ref PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id                    uuid                     NOT NULL,
    channel               character varying(20)    NOT NULL,
    recipient_customer_id uuid,
    recipient_name        character varying(120),
    recipient_email       character varying(160),
    target_user_id        uuid,
    target_role           character varying(30),
    subject               character varying(200)   NOT NULL,
    body                  character varying(2000)  NOT NULL,
    event_type            character varying(60)    NOT NULL,
    source_event_id       uuid                     NOT NULL,
    status                character varying(20)    NOT NULL,
    attempts              integer                  NOT NULL,
    last_error            character varying(500),
    created_at            timestamp with time zone NOT NULL,
    sent_at               timestamp with time zone,
    read_at               timestamp with time zone,
    CONSTRAINT pk_notifications PRIMARY KEY (id)
);

CREATE INDEX IF NOT EXISTS ix_notifications_channel_status ON notifications (channel, status);
CREATE INDEX IF NOT EXISTS ix_notifications_recipient_customer_id ON notifications (recipient_customer_id);
CREATE INDEX IF NOT EXISTS ix_notifications_target_role ON notifications (target_role);
CREATE INDEX IF NOT EXISTS ix_notifications_target_user_id ON notifications (target_user_id);
