"""Esquema inicial de motorcycle_db.

Es el mismo que creó la versión .NET (EF Core), por eso usa IF NOT EXISTS: en una base que ya
existía no cambia nada y en una base vacía la crea.

Revision ID: 0001
"""

from alembic import op

revision = "0001"
down_revision = None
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
        CREATE TABLE IF NOT EXISTS brands (
            id         uuid                     NOT NULL,
            name       character varying(60)    NOT NULL,
            created_at timestamp with time zone NOT NULL,
            CONSTRAINT pk_brands PRIMARY KEY (id)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS ix_brands_name ON brands (name);

        CREATE TABLE IF NOT EXISTS models (
            id         uuid                     NOT NULL,
            brand_id   uuid                     NOT NULL,
            name       character varying(80)    NOT NULL,
            category   character varying(40),
            created_at timestamp with time zone NOT NULL,
            CONSTRAINT pk_models PRIMARY KEY (id),
            CONSTRAINT fk_models_brands_brand_id FOREIGN KEY (brand_id) REFERENCES brands (id) ON DELETE CASCADE
        );
        CREATE UNIQUE INDEX IF NOT EXISTS ix_models_brand_id_name ON models (brand_id, name);

        CREATE TABLE IF NOT EXISTS versions (
            id                        uuid                   NOT NULL,
            model_id                  uuid                   NOT NULL,
            name                      character varying(60)  NOT NULL,
            engine_cc                 integer                NOT NULL,
            base_price                numeric(12,2)          NOT NULL,
            spec_cooling              character varying(40),
            spec_engine_type          character varying(80),
            spec_front_brake          character varying(80),
            spec_fuel_capacity_liters numeric(5,1),
            spec_fuel_system          character varying(60),
            spec_highlights           character varying(1000),
            spec_power_hp             numeric(6,1),
            spec_rear_brake           character varying(80),
            spec_seat_height_mm       integer,
            spec_start_system         character varying(40),
            spec_tires                character varying(80),
            spec_top_speed_kmh        integer,
            spec_torque_nm            numeric(6,1),
            spec_transmission         character varying(60),
            spec_weight_kg            numeric(6,1),
            CONSTRAINT pk_versions PRIMARY KEY (id),
            CONSTRAINT fk_versions_models_model_id FOREIGN KEY (model_id) REFERENCES models (id) ON DELETE CASCADE
        );
        CREATE UNIQUE INDEX IF NOT EXISTS ix_versions_model_id_name ON versions (model_id, name);

        CREATE TABLE IF NOT EXISTS units (
            id             uuid                     NOT NULL,
            origin         character varying(20)    NOT NULL,
            version_id     uuid,
            vin            character varying(17),
            serial_number  character varying(30),
            brand          character varying(60)    NOT NULL,
            model          character varying(80)    NOT NULL,
            version_name   character varying(60),
            color          character varying(40)    NOT NULL,
            year           integer                  NOT NULL,
            price          numeric(12,2),
            status         character varying(20)    NOT NULL,
            owner_id       uuid,
            owner_name     character varying(120),
            reservation_id uuid,
            customer_id    uuid,
            sale_id        uuid,
            row_version    integer                  NOT NULL,
            created_at     timestamp with time zone NOT NULL,
            updated_at     timestamp with time zone NOT NULL,
            CONSTRAINT pk_units PRIMARY KEY (id)
        );
        CREATE INDEX IF NOT EXISTS ix_units_owner_id ON units (owner_id);
        CREATE UNIQUE INDEX IF NOT EXISTS ix_units_serial_number ON units (serial_number);
        CREATE INDEX IF NOT EXISTS ix_units_status ON units (status);
        CREATE INDEX IF NOT EXISTS ix_units_version_id ON units (version_id);
        CREATE UNIQUE INDEX IF NOT EXISTS ix_units_vin ON units (vin);
        """
    )


def downgrade() -> None:
    raise NotImplementedError("El esquema inicial no se revierte.")
