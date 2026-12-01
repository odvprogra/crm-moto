-- Esquema inicial de inventory_db. Es el mismo que creó la versión .NET (EF Core), por eso usa
-- IF NOT EXISTS: en una base que ya existía no cambia nada y en una base vacía la crea.

CREATE TABLE IF NOT EXISTS parts (
    id            uuid                     NOT NULL,
    code          character varying(30)    NOT NULL,
    name          character varying(120)   NOT NULL,
    unit_price    numeric(12,2)            NOT NULL,
    stock         integer                  NOT NULL,
    reserved      integer                  NOT NULL,
    minimum_stock integer                  NOT NULL,
    row_version   integer                  NOT NULL,
    created_at    timestamp with time zone NOT NULL,
    updated_at    timestamp with time zone NOT NULL,
    CONSTRAINT pk_parts PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_parts_code ON parts (code);

CREATE TABLE IF NOT EXISTS stock_movements (
    id         uuid                     NOT NULL,
    part_id    uuid                     NOT NULL,
    type       character varying(10)    NOT NULL,
    quantity   integer                  NOT NULL,
    reference  character varying(120)   NOT NULL,
    created_at timestamp with time zone NOT NULL,
    CONSTRAINT pk_stock_movements PRIMARY KEY (id),
    CONSTRAINT fk_stock_movements_parts_part_id FOREIGN KEY (part_id) REFERENCES parts (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_stock_movements_part_id_created_at ON stock_movements (part_id, created_at);

CREATE TABLE IF NOT EXISTS stock_reservations (
    id                uuid                     NOT NULL,
    part_id           uuid                     NOT NULL,
    service_order_id  uuid                     NOT NULL,
    part_usage_id     uuid                     NOT NULL,
    quantity          integer                  NOT NULL,
    quantity_consumed integer                  NOT NULL,
    status            character varying(20)    NOT NULL,
    created_at        timestamp with time zone NOT NULL,
    activated_at      timestamp with time zone,
    closed_at         timestamp with time zone,
    CONSTRAINT pk_stock_reservations PRIMARY KEY (id),
    CONSTRAINT fk_stock_reservations_parts_part_id FOREIGN KEY (part_id) REFERENCES parts (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_stock_reservations_part_id ON stock_reservations (part_id);
CREATE UNIQUE INDEX IF NOT EXISTS ix_stock_reservations_part_usage_id ON stock_reservations (part_usage_id);
CREATE INDEX IF NOT EXISTS ix_stock_reservations_service_order_id_status ON stock_reservations (service_order_id, status);
