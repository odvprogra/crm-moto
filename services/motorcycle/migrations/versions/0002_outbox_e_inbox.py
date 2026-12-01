"""Outbox e inbox propios del servicio en Python (Diagrama_Arquitectura.md §4.1).

Las tablas de MassTransit y EF Core quedan sin uso y se eliminan.

Revision ID: 0002
"""

from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def _execute(sql: str) -> None:
    """asyncpg no acepta varias sentencias juntas: se mandan de a una."""
    for statement in sql.split(";"):
        if statement.strip():
            op.execute(statement)


def upgrade() -> None:
    _execute(
        """
        CREATE TABLE IF NOT EXISTS outbox_messages (
            id             bigint GENERATED ALWAYS AS IDENTITY,
            message_id     uuid                     NOT NULL,
            message_type   character varying(200)   NOT NULL,
            kind           character varying(10)    NOT NULL,
            destination    character varying(200)   NOT NULL,
            correlation_id uuid,
            body           jsonb                    NOT NULL,
            created_at     timestamp with time zone NOT NULL DEFAULT now(),
            sent_at        timestamp with time zone,
            CONSTRAINT pk_outbox_messages PRIMARY KEY (id),
            CONSTRAINT uq_outbox_messages_message_id UNIQUE (message_id)
        );
        CREATE INDEX IF NOT EXISTS ix_outbox_messages_pending ON outbox_messages (id) WHERE sent_at IS NULL;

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
        """
    )


def downgrade() -> None:
    _execute("DROP TABLE IF EXISTS inbox_messages; DROP TABLE IF EXISTS outbox_messages;")
