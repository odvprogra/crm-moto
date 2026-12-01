-- Esquema inicial de sales_db. Es el mismo que creó la versión .NET (EF Core, tres migraciones), por eso
-- usa IF NOT EXISTS: en una base que ya existía no cambia nada y en una base vacía la crea.

CREATE SEQUENCE IF NOT EXISTS quotation_numbers START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS sale_numbers START WITH 1 INCREMENT BY 1;
CREATE SEQUENCE IF NOT EXISTS opportunity_numbers START WITH 1 INCREMENT BY 1;

CREATE TABLE IF NOT EXISTS customers (
    id          uuid                     NOT NULL,
    type        character varying(20)    NOT NULL,
    full_name   character varying(120)   NOT NULL,
    document_id character varying(20),
    phone       character varying(20)    NOT NULL,
    email       character varying(160),
    interest    character varying(300),
    created_at  timestamp with time zone NOT NULL,
    updated_at  timestamp with time zone NOT NULL,
    CONSTRAINT pk_customers PRIMARY KEY (id)
);
CREATE UNIQUE INDEX IF NOT EXISTS ix_customers_document_id ON customers (document_id);
CREATE INDEX IF NOT EXISTS ix_customers_full_name ON customers (full_name);

CREATE TABLE IF NOT EXISTS sellers (
    id         uuid                     NOT NULL,
    full_name  character varying(120)   NOT NULL,
    is_active  boolean                  NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    CONSTRAINT pk_sellers PRIMARY KEY (id)
);

CREATE TABLE IF NOT EXISTS opportunities (
    id                      uuid                     NOT NULL,
    number                  character varying(20)    NOT NULL,
    customer_id             uuid                     NOT NULL,
    customer_name           character varying(120)   NOT NULL,
    source                  character varying(20)    NOT NULL,
    interest                character varying(200)   NOT NULL,
    budget                  numeric(12,2),
    payment_preference      character varying(20)    NOT NULL,
    stage                   character varying(20)    NOT NULL,
    quoted_at               timestamp with time zone,
    sale_id                 uuid,
    lost_reason             character varying(300),
    created_at              timestamp with time zone NOT NULL,
    updated_at              timestamp with time zone NOT NULL,
    closed_at               timestamp with time zone,
    seller_id               uuid                     NOT NULL,
    seller_name             character varying(120)   NOT NULL,
    first_activity_at       timestamp with time zone,
    lost_reason_code        character varying(30),
    next_action_at          timestamp with time zone,
    next_action_note        character varying(300),
    next_action_reminded_at timestamp with time zone,
    CONSTRAINT pk_opportunities PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_opportunities_customer_id ON opportunities (customer_id);
CREATE INDEX IF NOT EXISTS ix_opportunities_next_action_at ON opportunities (next_action_at);
CREATE UNIQUE INDEX IF NOT EXISTS ix_opportunities_number ON opportunities (number);
CREATE INDEX IF NOT EXISTS ix_opportunities_seller_id ON opportunities (seller_id);
CREATE INDEX IF NOT EXISTS ix_opportunities_stage ON opportunities (stage);

CREATE TABLE IF NOT EXISTS opportunity_activities (
    id             uuid                     NOT NULL,
    opportunity_id uuid                     NOT NULL,
    type           character varying(20)    NOT NULL,
    notes          character varying(500)   NOT NULL,
    occurred_at    timestamp with time zone NOT NULL,
    author_id      uuid                     NOT NULL,
    author_name    character varying(120)   NOT NULL,
    created_at     timestamp with time zone NOT NULL,
    CONSTRAINT pk_opportunity_activities PRIMARY KEY (id),
    CONSTRAINT fk_opportunity_activities_opportunities_opportunity_id
        FOREIGN KEY (opportunity_id) REFERENCES opportunities (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_opportunity_activities_opportunity_id_occurred_at ON opportunity_activities (opportunity_id, occurred_at);

CREATE TABLE IF NOT EXISTS quotations (
    id               uuid                     NOT NULL,
    number           character varying(20)    NOT NULL,
    customer_id      uuid                     NOT NULL,
    customer_name    character varying(120)   NOT NULL,
    unit_id          uuid                     NOT NULL,
    unit_identifier  character varying(30)    NOT NULL,
    unit_description character varying(200)   NOT NULL,
    unit_color       character varying(40)    NOT NULL,
    unit_price       numeric(12,2)            NOT NULL,
    discount_type    character varying(20)    NOT NULL,
    discount_value   numeric(12,2)            NOT NULL,
    subtotal         numeric(12,2)            NOT NULL,
    discount_amount  numeric(12,2)            NOT NULL,
    total            numeric(12,2)            NOT NULL,
    status           character varying(20)    NOT NULL,
    valid_until      timestamp with time zone NOT NULL,
    created_at       timestamp with time zone NOT NULL,
    sent_at          timestamp with time zone,
    accepted_at      timestamp with time zone,
    closed_at        timestamp with time zone,
    reservation_id   uuid,
    opportunity_id   uuid,
    seller_id        uuid                     NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
    seller_name      character varying(120)   NOT NULL DEFAULT 'Sin vendedor asignado',
    CONSTRAINT pk_quotations PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_quotations_customer_id ON quotations (customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS ix_quotations_number ON quotations (number);
CREATE INDEX IF NOT EXISTS ix_quotations_opportunity_id ON quotations (opportunity_id);
CREATE INDEX IF NOT EXISTS ix_quotations_seller_id ON quotations (seller_id);
CREATE INDEX IF NOT EXISTS ix_quotations_status ON quotations (status);

CREATE TABLE IF NOT EXISTS quotation_items (
    id           uuid                   NOT NULL,
    quotation_id uuid                   NOT NULL,
    description  character varying(120) NOT NULL,
    quantity     integer                NOT NULL,
    unit_price   numeric(12,2)          NOT NULL,
    CONSTRAINT pk_quotation_items PRIMARY KEY (id),
    CONSTRAINT fk_quotation_items_quotations_quotation_id FOREIGN KEY (quotation_id) REFERENCES quotations (id) ON DELETE CASCADE
);
CREATE INDEX IF NOT EXISTS ix_quotation_items_quotation_id ON quotation_items (quotation_id);

CREATE TABLE IF NOT EXISTS reservations (
    id               uuid                     NOT NULL,
    quotation_id     uuid                     NOT NULL,
    customer_id      uuid                     NOT NULL,
    customer_name    character varying(120)   NOT NULL,
    unit_id          uuid                     NOT NULL,
    unit_identifier  character varying(30)    NOT NULL,
    unit_description character varying(200)   NOT NULL,
    unit_color       character varying(40)    NOT NULL,
    unit_price       numeric(12,2)            NOT NULL,
    status           character varying(20)    NOT NULL,
    requested_at     timestamp with time zone NOT NULL,
    activated_at     timestamp with time zone,
    expires_at       timestamp with time zone,
    closed_at        timestamp with time zone,
    reason           character varying(300),
    unit_released_at timestamp with time zone,
    opportunity_id   uuid,
    seller_id        uuid                     NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
    seller_name      character varying(120)   NOT NULL DEFAULT 'Sin vendedor asignado',
    CONSTRAINT pk_reservations PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_reservations_customer_id ON reservations (customer_id);
CREATE INDEX IF NOT EXISTS ix_reservations_seller_id ON reservations (seller_id);
CREATE INDEX IF NOT EXISTS ix_reservations_status ON reservations (status);

CREATE TABLE IF NOT EXISTS sales (
    id                    uuid                     NOT NULL,
    number                character varying(20)    NOT NULL,
    reservation_id        uuid                     NOT NULL,
    quotation_id          uuid                     NOT NULL,
    customer_id           uuid                     NOT NULL,
    customer_name         character varying(120)   NOT NULL,
    unit_id               uuid                     NOT NULL,
    unit_identifier       character varying(30)    NOT NULL,
    unit_description      character varying(200)   NOT NULL,
    unit_color            character varying(40)    NOT NULL,
    unit_price            numeric(12,2)            NOT NULL,
    total                 numeric(12,2)            NOT NULL,
    payment_method        character varying(20)    NOT NULL,
    payment_reference     character varying(60)    NOT NULL,
    status                character varying(30)    NOT NULL,
    confirmed_at          timestamp with time zone NOT NULL,
    ready_for_delivery_at timestamp with time zone,
    delivered_at          timestamp with time zone,
    delivery_notes        character varying(300),
    owner_assigned_at     timestamp with time zone,
    cancelled_at          timestamp with time zone,
    cancel_reason         character varying(300),
    unit_released_at      timestamp with time zone,
    opportunity_id        uuid,
    seller_id             uuid                     NOT NULL DEFAULT '00000000-0000-0000-0000-000000000000',
    seller_name           character varying(120)   NOT NULL DEFAULT 'Sin vendedor asignado',
    CONSTRAINT pk_sales PRIMARY KEY (id)
);
CREATE INDEX IF NOT EXISTS ix_sales_customer_id ON sales (customer_id);
CREATE UNIQUE INDEX IF NOT EXISTS ix_sales_number ON sales (number);
CREATE INDEX IF NOT EXISTS ix_sales_seller_id ON sales (seller_id);
CREATE INDEX IF NOT EXISTS ix_sales_status ON sales (status);
