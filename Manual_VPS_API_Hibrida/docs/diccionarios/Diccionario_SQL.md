# Diccionario de datos PostgreSQL 16

Estructura consultada en el motor PostgreSQL 16 después de importar el esquema. Incluye 25 tablas de negocio y tres técnicas. Los ejemplos son ficticios.

## tb_carts

**Descripción:** Carrito activo por usuario.
**Endpoints/servicios relacionados:** /api/v1/carts/{userId}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `user_id` | `integer` | No | — | `tb_users.id`, UNIQUE | `101` |
| `status` | `boolean` | Sí | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `fk_cart_user` `FOREIGN KEY (user_id) REFERENCES tb_users(id)`
- `tb_carts_pkey` `PRIMARY KEY (id)`
- `uq_cart_user` `UNIQUE (user_id)`

**Índices**

- `CREATE UNIQUE INDEX tb_carts_pkey ON public.tb_carts USING btree (id)`
- `CREATE UNIQUE INDEX uq_cart_user ON public.tb_carts USING btree (user_id)`

## tb_logs

**Descripción:** Bitácora SQL de auditoría (actor, acción, tabla, antes/después).
**Endpoints/servicios relacionados:** /api/v1/logs, /api/v1/logs/sql, /api/v1/logs/requests/{requestId}, /api/v1/logs/statistics

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `bigint` | No | `IDENTITY` | PK | `101` |
| `table_name` | `character varying(100)` | No | `''::character varying` | — | `Ejemplo` |
| `operation` | `character varying(30)` | No | — | — | `Ejemplo` |
| `db_users` | `character varying(120)` | No | `'api'::character varying` | — | `Ejemplo` |
| `description` | `text` | No | `''::text` | — | — |
| `operation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `operation_status` | `boolean` | No | `true` | — | `true` |
| `event_id` | `uuid` | No | `gen_random_uuid()` | UNIQUE | — |
| `request_id` | `character varying(80)` | Sí | — | — | `Ejemplo` |
| `job_id` | `uuid` | Sí | — | — | — |
| `actor_id` | `integer` | Sí | — | — | `101` |
| `actor_role` | `character varying(30)` | Sí | — | — | `Ejemplo` |
| `occurred_at` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `ip` | `inet` | Sí | — | — | — |
| `engine` | `character varying(20)` | Sí | — | — | `Ejemplo` |
| `resource` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `record_id` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `method` | `character varying(10)` | Sí | — | — | `Ejemplo` |
| `endpoint` | `character varying(300)` | Sí | — | — | `Ejemplo` |
| `before_state` | `jsonb` | Sí | — | — | `{}` |
| `after_state` | `jsonb` | Sí | — | — | `{}` |
| `outcome` | `u3_audit_outcome` | No | `'SUCCESS'::u3_audit_outcome` | — | — |
| `http_status` | `smallint` | Sí | — | — | — |
| `source` | `character varying(30)` | Sí | — | — | `Ejemplo` |
| `duration_ms` | `integer` | Sí | — | — | `101` |

**Restricciones declaradas**

- `chk_logs_duration` `CHECK (((duration_ms IS NULL) OR (duration_ms >= 0)))`
- `chk_logs_http_status` `CHECK (((http_status IS NULL) OR ((http_status >= 100) AND (http_status <= 599))))`
- `tb_logs_pkey` `PRIMARY KEY (id)`
- `uq_logs_event` `UNIQUE (event_id)`

**Índices**

- `CREATE INDEX idx_logs_actor ON public.tb_logs USING btree (actor_id, occurred_at DESC)`
- `CREATE INDEX idx_logs_job_id ON public.tb_logs USING btree (job_id)`
- `CREATE INDEX idx_logs_occurred_at ON public.tb_logs USING btree (occurred_at DESC)`
- `CREATE INDEX idx_logs_outcome_date ON public.tb_logs USING btree (outcome, occurred_at DESC)`
- `CREATE INDEX idx_logs_request_id ON public.tb_logs USING btree (request_id)`
- `CREATE INDEX idx_logs_resource_record ON public.tb_logs USING btree (resource, record_id)`
- `CREATE INDEX idx_logs_role_outcome ON public.tb_logs USING btree (actor_role, outcome)`
- `CREATE INDEX idx_logs_table_operation_date ON public.tb_logs USING btree (table_name, operation, operation_date)`
- `CREATE UNIQUE INDEX tb_logs_pkey ON public.tb_logs USING btree (id)`
- `CREATE UNIQUE INDEX uq_logs_event ON public.tb_logs USING btree (event_id)`

## tb_order_cancellations

**Descripción:** Solicitudes de cancelación de pedido.
**Endpoints/servicios relacionados:** /api/v1/cancellations, /api/v1/cancellations/{id}/status

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `order_id` | `integer` | Sí | — | `tb_orders.id` | `101` |
| `buyer_order_id` | `integer` | Sí | — | — | `101` |
| `requested_by_user_id` | `integer` | Sí | — | `tb_users.id` | `101` |
| `cancellation_scope` | `u3_cancellation_scope` | No | `'WholeOrder'::u3_cancellation_scope` | — | — |
| `reason_code` | `character varying(60)` | Sí | — | — | `Ejemplo` |
| `reason_detail` | `character varying(1000)` | Sí | — | — | `Ejemplo` |
| `cancellation_status` | `u3_cancellation_status` | No | `'Requested'::u3_cancellation_status` | — | — |
| `requested_at` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `reviewed_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `completed_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `internal_notes` | `character varying(1000)` | Sí | — | — | `Ejemplo` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_cancellations_target` `CHECK (((order_id IS NOT NULL) AND (buyer_order_id IS NULL)))`
- `fk_cancellations_order` `FOREIGN KEY (order_id) REFERENCES tb_orders(id)`
- `fk_cancellations_requester` `FOREIGN KEY (requested_by_user_id) REFERENCES tb_users(id)`
- `tb_order_cancellations_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_cancellations_order ON public.tb_order_cancellations USING btree (order_id)`
- `CREATE INDEX idx_cancellations_requester ON public.tb_order_cancellations USING btree (requested_by_user_id)`
- `CREATE UNIQUE INDEX tb_order_cancellations_pkey ON public.tb_order_cancellations USING btree (id)`

## tb_orders

**Descripción:** Pedidos con totales, estado, usuario comprador y metadatos.
**Endpoints/servicios relacionados:** /api/v1/orders, /api/v1/orders/{id}, /api/v1/orders/{id}/detail, /api/v1/carts/{userId}/checkout

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `key` | `character varying(40)` | No | — | — | `Ejemplo` |
| `user_id` | `integer` | No | — | `tb_users.id` | `101` |
| `total_products` | `integer` | No | — | — | `101` |
| `total_cost` | `numeric(10,3)` | No | `0.000` | — | `12.50` |
| `status_string` | `u3_order_status` | No | `'Registered'::u3_order_status` | — | — |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `subtotal` | `numeric(12,2)` | No | `0.00` | — | `12.50` |
| `shipping_cost` | `numeric(12,2)` | No | `0.00` | — | `12.50` |
| `fulfillment_status` | `u3_fulfillment_status` | No | `'Pending'::u3_fulfillment_status` | — | — |
| `idempotency_key` | `character varying(140)` | Sí | — | — | `Ejemplo` |
| `request_id` | `character varying(80)` | Sí | — | — | `Ejemplo` |
| `hybrid_status` | `u3_hybrid_status` | No | `'SYNCED'::u3_hybrid_status` | — | — |
| `tracking_document_id` | `character varying(100)` | Sí | — | — | `Ejemplo` |

**Restricciones declaradas**

- `chk_orders_cost` `CHECK (((total_cost >= (0)::numeric) AND (subtotal >= (0)::numeric) AND (shipping_cost >= (0)::numeric)))`
- `chk_orders_total_products` `CHECK ((total_products >= 0))`
- `fk_orders_user` `FOREIGN KEY (user_id) REFERENCES tb_users(id)`
- `tb_orders_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_orders_status ON public.tb_orders USING btree (status_string)`
- `CREATE INDEX idx_orders_user_date ON public.tb_orders USING btree (user_id, creation_date DESC)`
- `CREATE UNIQUE INDEX tb_orders_pkey ON public.tb_orders USING btree (id)`
- `CREATE UNIQUE INDEX uq_orders_idempotency ON public.tb_orders USING btree (idempotency_key) WHERE (idempotency_key IS NOT NULL)`

## tb_payment_methods

**Descripción:** M?todos de pago disponibles en plataforma.
**Endpoints/servicios relacionados:** /api/v1/payment-methods, /api/v1/payment-methods/{id}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `name` | `character varying(60)` | No | — | UNIQUE | `Ejemplo` |
| `description` | `character varying(255)` | Sí | — | — | `Ejemplo` |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `tb_payment_methods_pkey` `PRIMARY KEY (id)`
- `uq_payment_method_name` `UNIQUE (name)`

**Índices**

- `CREATE UNIQUE INDEX tb_payment_methods_pkey ON public.tb_payment_methods USING btree (id)`
- `CREATE UNIQUE INDEX uq_payment_method_name ON public.tb_payment_methods USING btree (name)`

## tb_payment_transaction

**Descripción:** Transacciones de pasarela asociadas a pagos.
**Endpoints/servicios relacionados:** /api/v1/payments/{id}/transactions (solo lectura; creaci?n autom?tica en flujo de pago)

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `payment_id` | `integer` | No | — | `tb_payments.id`, `tb_refunds.payment_id` | `101` |
| `refund_id` | `integer` | Sí | — | `tb_refunds.id` | `101` |
| `transaction_type` | `u3_transaction_type` | No | — | — | — |
| `transaction_status` | `u3_transaction_status` | No | `'Pending'::u3_transaction_status` | — | — |
| `amount` | `numeric(10,2)` | No | — | — | `12.50` |
| `currency` | `character(3)` | No | `'MXN'::bpchar` | — | `Ejemplo` |
| `provider` | `character varying(60)` | Sí | — | — | `Ejemplo` |
| `provider_transaction_id` | `character varying(150)` | Sí | — | — | `Ejemplo` |
| `idempotency_key` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `response_code` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `response_message` | `character varying(500)` | Sí | — | — | `Ejemplo` |
| `request_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `response_date` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_payment_transaction_amount` `CHECK ((amount > (0)::numeric))`
- `chk_payment_transaction_refund` `CHECK (((transaction_type <> 'Refund'::u3_transaction_type) OR (refund_id IS NOT NULL)))`
- `fk_pt_payment` `FOREIGN KEY (payment_id) REFERENCES tb_payments(id)`
- `fk_pt_refund_payment` `FOREIGN KEY (refund_id, payment_id) REFERENCES tb_refunds(id, payment_id) DEFERRABLE INITIALLY DEFERRED`
- `tb_payment_transaction_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_payment_transaction_payment ON public.tb_payment_transaction USING btree (payment_id)`
- `CREATE UNIQUE INDEX tb_payment_transaction_pkey ON public.tb_payment_transaction USING btree (id)`
- `CREATE UNIQUE INDEX uq_payment_transaction_idempotency ON public.tb_payment_transaction USING btree (provider, idempotency_key) WHERE (idempotency_key IS NOT NULL)`
- `CREATE UNIQUE INDEX uq_payment_transaction_provider_ref ON public.tb_payment_transaction USING btree (provider, provider_transaction_id) WHERE (provider_transaction_id IS NOT NULL)`

## tb_payments

**Descripción:** Pagos de pedidos.
**Endpoints/servicios relacionados:** /api/v1/payments, /api/v1/orders/{id}/payments, /api/v1/payments/{id}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `order_id` | `integer` | No | — | `tb_orders.id` | `101` |
| `payment_method_id` | `integer` | No | — | `tb_payment_methods.id` | `101` |
| `amount` | `numeric(10,2)` | No | — | — | `12.50` |
| `currency` | `character(3)` | No | `'MXN'::bpchar` | — | `Ejemplo` |
| `payment_status` | `u3_payment_status` | No | `'Pending'::u3_payment_status` | — | — |
| `provider` | `character varying(60)` | Sí | — | — | `Ejemplo` |
| `provider_reference` | `character varying(150)` | Sí | — | — | — |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `paid_date` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_payment_amount` `CHECK ((amount > (0)::numeric))`
- `fk_payment_method` `FOREIGN KEY (payment_method_id) REFERENCES tb_payment_methods(id)`
- `fk_payment_order` `FOREIGN KEY (order_id) REFERENCES tb_orders(id)`
- `tb_payments_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_payment_order ON public.tb_payments USING btree (order_id)`
- `CREATE UNIQUE INDEX tb_payments_pkey ON public.tb_payments USING btree (id)`
- `CREATE UNIQUE INDEX uq_payment_provider_reference ON public.tb_payments USING btree (provider, provider_reference) WHERE (provider_reference IS NOT NULL)`

## tb_people

**Descripción:** Datos personales vinculados a usuario (nombre, apellido, fecha de nacimiento, etc.).
**Endpoints/servicios relacionados:** /api/v1/auth/register, /api/v1/users/{id}/profile, /api/v1/resources/people

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `person_id` | `bigint` | No | `IDENTITY` | PK | `101` |
| `user_id` | `integer` | No | — | `tb_users.id` | `101` |
| `title` | `character varying(30)` | Sí | — | — | `Ejemplo` |
| `given_names` | `character varying(150)` | No | — | — | `Ejemplo` |
| `family_names` | `character varying(150)` | Sí | — | — | `Ejemplo` |
| `birth_date` | `date` | Sí | — | — | `2026-01-01` |
| `gender_id` | `u3_gender` | Sí | — | — | — |
| `phone` | `character varying(25)` | Sí | — | — | — |
| `country_code` | `character(2)` | Sí | — | — | `Ejemplo` |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `fk_people_user` `FOREIGN KEY (user_id) REFERENCES tb_users(id) ON UPDATE CASCADE ON DELETE RESTRICT`
- `tb_people_pkey` `PRIMARY KEY (person_id)`

**Índices**

- `CREATE INDEX idx_people_user_id ON public.tb_people USING btree (user_id)`
- `CREATE UNIQUE INDEX tb_people_pkey ON public.tb_people USING btree (person_id)`

## tb_products

**Descripción:** Catálogo de productos con precio, stock, SKU y estado.
**Endpoints/servicios relacionados:** /api/v1/products, /api/v1/products/{id}, /api/v1/products/{id}/detail

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `sku` | `character varying(50)` | No | — | UNIQUE | `Ejemplo` |
| `name` | `character varying(250)` | No | — | — | `Ejemplo` |
| `description` | `text` | Sí | — | — | — |
| `current_price` | `numeric(10,2)` | No | `0.00` | — | `12.50` |
| `current_stock` | `integer` | No | `0` | — | `101` |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_products_price` `CHECK ((current_price >= (0)::numeric))`
- `chk_products_stock` `CHECK ((current_stock >= 0))`
- `tb_products_pkey` `PRIMARY KEY (id)`
- `uq_products_sku` `UNIQUE (sku)`

**Índices**

- `CREATE INDEX idx_products_status_name ON public.tb_products USING btree (status, name)`
- `CREATE UNIQUE INDEX tb_products_pkey ON public.tb_products USING btree (id)`
- `CREATE UNIQUE INDEX uq_products_sku ON public.tb_products USING btree (sku)`

## tb_refunds

**Descripción:** Reembolsos ligados a pagos/cancelaciones/devoluciones.
**Endpoints/servicios relacionados:** /api/v1/refunds, /api/v1/refunds/{id}/status

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK, UNIQUE | `101` |
| `payment_id` | `integer` | No | — | `tb_payments.id`, UNIQUE | `101` |
| `cancellation_id` | `integer` | Sí | — | `tb_order_cancellations.id` | `101` |
| `return_id` | `integer` | Sí | — | `tb_returns.id` | `101` |
| `reason` | `u3_refund_reason` | No | — | — | — |
| `amount` | `numeric(10,2)` | No | — | — | `12.50` |
| `currency` | `character(3)` | No | `'MXN'::bpchar` | — | `Ejemplo` |
| `refund_status` | `u3_refund_status` | No | `'Pending'::u3_refund_status` | — | — |
| `provider` | `character varying(60)` | Sí | — | — | `Ejemplo` |
| `provider_reference` | `character varying(150)` | Sí | — | — | — |
| `requested_by_user_id` | `integer` | Sí | — | `tb_users.id` | `101` |
| `reason_detail` | `character varying(1000)` | Sí | — | — | `Ejemplo` |
| `requested_at` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `processed_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_refunds_amount` `CHECK ((amount > (0)::numeric))`
- `chk_refunds_source` `CHECK ((((reason = 'Cancellation'::u3_refund_reason) AND (cancellation_id IS NOT NULL) AND (return_id IS NULL)) OR ((reason = 'Return'::u3_refund_reason) AND (return_id IS NOT NULL) AND (cancellation_id IS NULL)) OR ((reason = ANY (ARRAY['Adjustment'::u3_refund_reason, 'Goodwill'::u3_refund_reason])) AND (cancellation_id IS NULL) AND (return_id IS NULL))))`
- `fk_refunds_cancellation` `FOREIGN KEY (cancellation_id) REFERENCES tb_order_cancellations(id)`
- `fk_refunds_payment` `FOREIGN KEY (payment_id) REFERENCES tb_payments(id)`
- `fk_refunds_requester` `FOREIGN KEY (requested_by_user_id) REFERENCES tb_users(id)`
- `fk_refunds_return` `FOREIGN KEY (return_id) REFERENCES tb_returns(id)`
- `tb_refunds_pkey` `PRIMARY KEY (id)`
- `uq_refunds_id_payment` `UNIQUE (id, payment_id)`

**Índices**

- `CREATE INDEX idx_refunds_payment ON public.tb_refunds USING btree (payment_id)`
- `CREATE UNIQUE INDEX tb_refunds_pkey ON public.tb_refunds USING btree (id)`
- `CREATE UNIQUE INDEX uq_refunds_id_payment ON public.tb_refunds USING btree (id, payment_id)`
- `CREATE UNIQUE INDEX uq_refunds_provider_reference ON public.tb_refunds USING btree (provider, provider_reference) WHERE (provider_reference IS NOT NULL)`

## tb_returns

**Descripción:** Solicitudes de devolución.
**Endpoints/servicios relacionados:** /api/v1/returns, /api/v1/returns/{id}/status

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `buyer_order_id` | `integer` | No | — | `tb_orders.id` | `101` |
| `requested_by_user_id` | `integer` | Sí | — | `tb_users.id` | `101` |
| `reason_code` | `character varying(60)` | Sí | — | — | `Ejemplo` |
| `reason_detail` | `character varying(1000)` | Sí | — | — | `Ejemplo` |
| `return_status` | `u3_return_status` | No | `'Requested'::u3_return_status` | — | — |
| `return_carrier` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `return_tracking_number` | `character varying(150)` | Sí | — | — | `Ejemplo` |
| `requested_at` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `authorized_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `received_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `closed_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `internal_notes` | `character varying(1000)` | Sí | — | — | `Ejemplo` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `fk_returns_order` `FOREIGN KEY (buyer_order_id) REFERENCES tb_orders(id)`
- `fk_returns_requester` `FOREIGN KEY (requested_by_user_id) REFERENCES tb_users(id)`
- `tb_returns_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_returns_order ON public.tb_returns USING btree (buyer_order_id)`
- `CREATE UNIQUE INDEX tb_returns_pkey ON public.tb_returns USING btree (id)`

## tb_shipments

**Descripción:** Env?os asociados a pedido.
**Endpoints/servicios relacionados:** /api/v1/shipments, /api/v1/shipments/{id}, /api/v1/orders/{id}/shipments

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `buyer_order_id` | `integer` | No | — | `tb_orders.id` | `101` |
| `address_id` | `bigint` | Sí | — | `tb_user_addresses.id` | `101` |
| `recipient_name` | `character varying(150)` | Sí | — | — | `Ejemplo` |
| `recipient_phone` | `character varying(25)` | Sí | — | — | — |
| `address_line_1` | `character varying(255)` | Sí | — | — | `Ejemplo` |
| `address_line_2` | `character varying(255)` | Sí | — | — | `Ejemplo` |
| `city` | `character varying(120)` | Sí | — | — | `Ejemplo` |
| `state_region` | `character varying(120)` | Sí | — | — | `Ejemplo` |
| `postal_code` | `character varying(20)` | Sí | — | — | `Ejemplo` |
| `country_code` | `character(2)` | Sí | — | — | `Ejemplo` |
| `carrier` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `service_level` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `tracking_number` | `character varying(150)` | Sí | — | — | `Ejemplo` |
| `tracking_url` | `character varying(500)` | Sí | — | — | `Ejemplo` |
| `shipment_status` | `u3_shipment_status` | No | `'Pending'::u3_shipment_status` | — | — |
| `shipping_cost` | `numeric(12,2)` | No | `0.00` | — | `12.50` |
| `shipped_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `estimated_delivery_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `delivered_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_shipments_cost` `CHECK ((shipping_cost >= (0)::numeric))`
- `fk_shipments_address` `FOREIGN KEY (address_id) REFERENCES tb_user_addresses(id)`
- `fk_shipments_order` `FOREIGN KEY (buyer_order_id) REFERENCES tb_orders(id)`
- `tb_shipments_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_shipments_order ON public.tb_shipments USING btree (buyer_order_id)`
- `CREATE INDEX idx_shipments_tracking ON public.tb_shipments USING btree (carrier, tracking_number)`
- `CREATE UNIQUE INDEX tb_shipments_pkey ON public.tb_shipments USING btree (id)`

## tb_u3_hybrid_operations

**Descripción:** Outbox/idempotencia de operaciones híbridas SQL-NoSQL.
**Endpoints/servicios relacionados:** /api/v1/hybrid/operations, /api/v1/hybrid/operations/{id}/reconcile, /api/v1/orders

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `uuid` | No | `gen_random_uuid()` | PK | — |
| `request_id` | `character varying(80)` | No | — | — | `Ejemplo` |
| `idempotency_key` | `character varying(140)` | No | — | UNIQUE | `Ejemplo` |
| `operation` | `character varying(60)` | No | — | — | `Ejemplo` |
| `resource` | `character varying(100)` | No | — | — | `Ejemplo` |
| `record_id` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `sql_state` | `character varying(20)` | No | `'PENDING'::character varying` | — | `Ejemplo` |
| `nosql_state` | `character varying(20)` | No | `'PENDING'::character varying` | — | `Ejemplo` |
| `status` | `u3_hybrid_status` | No | `'PENDING'::u3_hybrid_status` | — | — |
| `payload` | `jsonb` | Sí | — | — | `{}` |
| `attempts` | `integer` | No | `0` | — | `101` |
| `last_error` | `text` | Sí | — | — | — |
| `created_at` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `updated_at` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_hybrid_attempts` `CHECK ((attempts >= 0))`
- `tb_u3_hybrid_operations_pkey` `PRIMARY KEY (id)`
- `uq_hybrid_idempotency` `UNIQUE (idempotency_key)`

**Índices**

- `CREATE INDEX idx_hybrid_request ON public.tb_u3_hybrid_operations USING btree (request_id)`
- `CREATE INDEX idx_hybrid_status ON public.tb_u3_hybrid_operations USING btree (status, created_at)`
- `CREATE UNIQUE INDEX tb_u3_hybrid_operations_pkey ON public.tb_u3_hybrid_operations USING btree (id)`
- `CREATE UNIQUE INDEX uq_hybrid_idempotency ON public.tb_u3_hybrid_operations USING btree (idempotency_key)`

## tb_u3_schema_migrations

**Descripción:** Control de migraciones SQL aplicadas (checksum/fecha).
**Endpoints/servicios relacionados:** scripts/migracion/run_migrations.js (interno)

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `version` | `character varying(120)` | No | — | PK | `Ejemplo` |
| `checksum` | `character varying(64)` | No | — | — | `Ejemplo` |
| `applied_at` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `tb_u3_schema_migrations_pkey` `PRIMARY KEY (version)`

**Índices**

- `CREATE UNIQUE INDEX tb_u3_schema_migrations_pkey ON public.tb_u3_schema_migrations USING btree (version)`

## tb_u3_simulation_jobs

**Descripción:** Trazabilidad de jobs de simulación masiva.
**Endpoints/servicios relacionados:** /api/v1/simulation/jobs, /api/v1/simulation/jobs/{id}, /api/v1/simulation/*

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `uuid` | No | `gen_random_uuid()` | PK | — |
| `job_type` | `character varying(40)` | No | — | — | `Ejemplo` |
| `parameters` | `jsonb` | No | — | — | `{}` |
| `status` | `character varying(20)` | No | `'PENDING'::character varying` | — | `Ejemplo` |
| `requested_by` | `integer` | Sí | — | — | `101` |
| `request_id` | `character varying(80)` | Sí | — | — | `Ejemplo` |
| `created_at` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `started_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `finished_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `counts` | `jsonb` | Sí | — | — | `{}` |
| `errors` | `jsonb` | Sí | — | — | `{}` |
| `duration_ms` | `integer` | Sí | — | — | `101` |

**Restricciones declaradas**

- `chk_job_duration` `CHECK (((duration_ms IS NULL) OR (duration_ms >= 0)))`
- `chk_job_status` `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'RUNNING'::character varying, 'COMPLETED'::character varying, 'FAILED'::character varying, 'PARTIAL'::character varying])::text[])))`
- `tb_u3_simulation_jobs_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_sim_jobs_status ON public.tb_u3_simulation_jobs USING btree (status, created_at DESC)`
- `CREATE UNIQUE INDEX tb_u3_simulation_jobs_pkey ON public.tb_u3_simulation_jobs USING btree (id)`

## tb_user_addresses

**Descripción:** Domicilios relacionales de usuarios.
**Endpoints/servicios relacionados:** /api/v1/users/{id}/addresses, /api/v1/users/{id}/addresses/{addressId}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `bigint` | No | `IDENTITY` | PK | `101` |
| `user_id` | `integer` | No | — | `tb_users.id` | `101` |
| `address_label` | `character varying(100)` | No | — | — | `Ejemplo` |
| `recipient_name` | `character varying(150)` | Sí | — | — | `Ejemplo` |
| `recipient_phone` | `character varying(25)` | Sí | — | — | — |
| `delivery_instructions` | `character varying(500)` | Sí | — | — | `Ejemplo` |
| `latitude` | `numeric(10,7)` | Sí | — | — | `12.50` |
| `longitude` | `numeric(10,7)` | Sí | — | — | `12.50` |
| `is_default` | `boolean` | No | `false` | — | `true` |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_coordinates` `CHECK ((((latitude IS NULL) AND (longitude IS NULL)) OR ((latitude IS NOT NULL) AND (longitude IS NOT NULL))))`
- `chk_latitude` `CHECK (((latitude IS NULL) OR ((latitude >= ('-90'::integer)::numeric) AND (latitude <= (90)::numeric))))`
- `chk_longitude` `CHECK (((longitude IS NULL) OR ((longitude >= ('-180'::integer)::numeric) AND (longitude <= (180)::numeric))))`
- `fk_addresses_users` `FOREIGN KEY (user_id) REFERENCES tb_users(id)`
- `tb_user_addresses_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_user_addresses_user ON public.tb_user_addresses USING btree (user_id)`
- `CREATE UNIQUE INDEX tb_user_addresses_pkey ON public.tb_user_addresses USING btree (id)`

## tb_users

**Descripción:** Usuarios del sistema: identidad, correo, rol, estado y hash de contraseña.
**Endpoints/servicios relacionados:** /api/v1/users, /api/v1/auth/login, /api/v1/auth/register, /api/v1/auth/me, /api/v1/users/{id}/profile

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `email` | `character varying(80)` | No | — | UNIQUE | — |
| `nickname` | `character varying(100)` | No | — | UNIQUE | `Ejemplo` |
| `legacy_password_md5` | `character varying(64)` | Sí | — | — | — |
| `password_hash` | `character varying(255)` | Sí | — | — | — |
| `password_algo` | `character varying(20)` | No | `'bcrypt'::character varying` | — | — |
| `role` | `u3_business_role` | No | `'common'::u3_business_role` | — | — |
| `status` | `boolean` | No | `true` | — | `true` |
| `token_version` | `integer` | No | `0` | — | — |
| `failed_login_attempts` | `integer` | No | `0` | — | `101` |
| `locked_until` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `last_login` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `role_changed_at` | `timestamp with time zone` | Sí | — | — | `2026-01-01T12:00:00Z` |
| `created_by` | `integer` | Sí | — | — | `101` |
| `updated_by` | `integer` | Sí | — | — | `101` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_users_attempts` `CHECK ((failed_login_attempts >= 0))`
- `chk_users_email` `CHECK ((POSITION(('@'::text) IN (email)) > 1))`
- `chk_users_pass` `CHECK (((password_hash IS NOT NULL) OR (legacy_password_md5 IS NOT NULL)))`
- `tb_users_pkey` `PRIMARY KEY (id)`
- `uq_users_email` `UNIQUE (email)`
- `uq_users_nickname` `UNIQUE (nickname)`

**Índices**

- `CREATE UNIQUE INDEX tb_users_pkey ON public.tb_users USING btree (id)`
- `CREATE UNIQUE INDEX uq_users_email ON public.tb_users USING btree (email)`
- `CREATE UNIQUE INDEX uq_users_nickname ON public.tb_users USING btree (nickname)`

## tbc_categories

**Descripción:** Catálogo jer?rquico de categorías de productos.
**Endpoints/servicios relacionados:** /api/v1/categories, /api/v1/categories/{id}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `name` | `character varying(120)` | No | — | UNIQUE | `Ejemplo` |
| `description` | `text` | Sí | — | — | — |
| `sup_id_category` | `integer` | Sí | — | `tbc_categories.id` | `101` |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `fk_superior_category` `FOREIGN KEY (sup_id_category) REFERENCES tbc_categories(id) DEFERRABLE INITIALLY DEFERRED`
- `tbc_categories_pkey` `PRIMARY KEY (id)`
- `uq_categories_name` `UNIQUE (name)`

**Índices**

- `CREATE INDEX idx_categories_sup ON public.tbc_categories USING btree (sup_id_category)`
- `CREATE UNIQUE INDEX tbc_categories_pkey ON public.tbc_categories USING btree (id)`
- `CREATE UNIQUE INDEX uq_categories_name ON public.tbc_categories USING btree (name)`

## tbc_payment_methods_types

**Descripción:** Tipos de m?todos de pago (tarjeta, transferencia, etc.).
**Endpoints/servicios relacionados:** /api/v1/payment-method-types, /api/v1/payment-method-types/{id}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `code` | `character varying(30)` | No | — | UNIQUE | `Ejemplo` |
| `description` | `text` | No | — | — | — |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `tbc_payment_methods_types_pkey` `PRIMARY KEY (id)`
- `uq_payment_method_type_code` `UNIQUE (code)`

**Índices**

- `CREATE UNIQUE INDEX tbc_payment_methods_types_pkey ON public.tbc_payment_methods_types USING btree (id)`
- `CREATE UNIQUE INDEX uq_payment_method_type_code ON public.tbc_payment_methods_types USING btree (code)`

## tbd_address_components

**Descripción:** Componentes normalizados de dirección (calle, colonia, CP, etc.).
**Endpoints/servicios relacionados:** /api/v1/users/{id}/addresses (recurso compuesto transaccional)

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `bigint` | No | `IDENTITY` | PK, UNIQUE | `101` |
| `address_id` | `bigint` | No | — | `tb_user_addresses.id`, `tbd_address_components.address_id`, UNIQUE | `101` |
| `value` | `character varying(255)` | No | — | — | `Ejemplo` |
| `component_type` | `character varying(50)` | No | — | — | `Ejemplo` |
| `status` | `boolean` | No | `true` | — | `true` |
| `address_sup_id` | `bigint` | Sí | — | `tbd_address_components.id` | `101` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `fk_component_address` `FOREIGN KEY (address_id) REFERENCES tb_user_addresses(id) ON DELETE RESTRICT`
- `fk_component_parent` `FOREIGN KEY (address_id, address_sup_id) REFERENCES tbd_address_components(address_id, id) ON DELETE RESTRICT DEFERRABLE INITIALLY DEFERRED`
- `tbd_address_components_pkey` `PRIMARY KEY (id)`
- `uq_address_component` `UNIQUE (address_id, id)`

**Índices**

- `CREATE INDEX idx_address_parent ON public.tbd_address_components USING btree (address_id, address_sup_id)`
- `CREATE UNIQUE INDEX tbd_address_components_pkey ON public.tbd_address_components USING btree (id)`
- `CREATE UNIQUE INDEX uq_address_component ON public.tbd_address_components USING btree (address_id, id)`

## tbd_cancellation_items

**Descripción:** ?tems incluidos en cancelación.
**Endpoints/servicios relacionados:** /api/v1/cancellations (detalle de solicitud; creaci?n transaccional)

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `cancellation_id` | `integer` | No | — | `tb_order_cancellations.id`, UNIQUE | `101` |
| `order_item_id` | `integer` | No | — | `tbd_order_items.id`, UNIQUE | `101` |
| `quantity` | `integer` | No | — | — | `101` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_cancellation_items_quantity` `CHECK ((quantity > 0))`
- `fk_ci_cancellation` `FOREIGN KEY (cancellation_id) REFERENCES tb_order_cancellations(id)`
- `fk_ci_order_item` `FOREIGN KEY (order_item_id) REFERENCES tbd_order_items(id)`
- `tbd_cancellation_items_pkey` `PRIMARY KEY (id)`
- `uq_cancellation_order_item` `UNIQUE (cancellation_id, order_item_id)`

**Índices**

- `CREATE UNIQUE INDEX tbd_cancellation_items_pkey ON public.tbd_cancellation_items USING btree (id)`
- `CREATE UNIQUE INDEX uq_cancellation_order_item ON public.tbd_cancellation_items USING btree (cancellation_id, order_item_id)`

## tbd_cart_items

**Descripción:** ?tems del carrito con cantidad y precio.
**Endpoints/servicios relacionados:** /api/v1/carts/{userId}/items, /api/v1/carts/{userId}/items/{productId}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `cart_id` | `integer` | No | — | `tb_carts.id`, PK | `101` |
| `provider_id` | `integer` | No | — | `tb_users.id`, PK | `101` |
| `product_id` | `integer` | No | — | `tb_products.id`, PK | `101` |
| `quantity` | `integer` | No | `1` | — | `101` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_cart_quantity` `CHECK ((quantity > 0))`
- `fk_cart_items_cart` `FOREIGN KEY (cart_id) REFERENCES tb_carts(id)`
- `fk_cart_items_product` `FOREIGN KEY (product_id) REFERENCES tb_products(id)`
- `fk_cart_items_provider` `FOREIGN KEY (provider_id) REFERENCES tb_users(id)`
- `tbd_cart_items_pkey` `PRIMARY KEY (cart_id, provider_id, product_id)`

**Índices**

- `CREATE INDEX idx_cart_items_product ON public.tbd_cart_items USING btree (product_id)`
- `CREATE UNIQUE INDEX tbd_cart_items_pkey ON public.tbd_cart_items USING btree (cart_id, provider_id, product_id)`

## tbd_order_items

**Descripción:** Partidas de pedido (producto, cantidad, precio, subtotal).
**Endpoints/servicios relacionados:** /api/v1/orders/{id}/items, /api/v1/orders, /api/v1/carts/{userId}/checkout

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `buyer_order_id` | `integer` | No | — | `tb_orders.id` | `101` |
| `product_id` | `integer` | No | — | `tb_products.id` | `101` |
| `provider_id` | `integer` | Sí | — | `tb_users.id` | `101` |
| `product_name` | `character varying(255)` | No | — | — | `Ejemplo` |
| `quantity` | `integer` | No | — | — | `101` |
| `unit_price` | `numeric(12,2)` | No | — | — | `12.50` |
| `subtotal` | `numeric(14,2)` | Sí | `GENERATED: ((quantity)::numeric * unit_price)` | — | `12.50` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_order_items_price` `CHECK ((unit_price >= (0)::numeric))`
- `chk_order_items_quantity` `CHECK ((quantity > 0))`
- `fk_order_items_order` `FOREIGN KEY (buyer_order_id) REFERENCES tb_orders(id)`
- `fk_order_items_product` `FOREIGN KEY (product_id) REFERENCES tb_products(id)`
- `fk_order_items_provider` `FOREIGN KEY (provider_id) REFERENCES tb_users(id)`
- `tbd_order_items_pkey` `PRIMARY KEY (id)`

**Índices**

- `CREATE INDEX idx_order_items_order ON public.tbd_order_items USING btree (buyer_order_id)`
- `CREATE INDEX idx_order_items_product ON public.tbd_order_items USING btree (product_id)`
- `CREATE INDEX idx_order_items_provider ON public.tbd_order_items USING btree (provider_id)`
- `CREATE UNIQUE INDEX tbd_order_items_pkey ON public.tbd_order_items USING btree (id)`

## tbd_products_categories

**Descripción:** Relación N:M producto-categoría.
**Endpoints/servicios relacionados:** /api/v1/products/{id}/categories, PUT/DELETE /api/v1/products/{id}/categories/{categoryId}, POST/PATCH /api/v1/products con category_ids

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `category_id` | `integer` | No | — | `tbc_categories.id`, PK | `101` |
| `product_id` | `integer` | No | — | `tb_products.id`, PK | `101` |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `fk_pc_category` `FOREIGN KEY (category_id) REFERENCES tbc_categories(id)`
- `fk_pc_product` `FOREIGN KEY (product_id) REFERENCES tb_products(id)`
- `tbd_products_categories_pkey` `PRIMARY KEY (category_id, product_id)`

**Índices**

- `CREATE INDEX idx_pc_product ON public.tbd_products_categories USING btree (product_id)`
- `CREATE UNIQUE INDEX tbd_products_categories_pkey ON public.tbd_products_categories USING btree (category_id, product_id)`

## tbd_products_users_providers

**Descripción:** Relación producto-vendedor/proveedor.
**Endpoints/servicios relacionados:** /api/v1/products/{id}/providers, POST/PATCH/DELETE /api/v1/products/{id}/providers/{providerId}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `user_id` | `integer` | No | — | `tb_users.id`, PK | `101` |
| `product_id` | `integer` | No | — | `tb_products.id`, PK | `101` |
| `type_ownership` | `u3_ownership_type` | Sí | — | — | — |
| `status` | `boolean` | No | `true` | — | `true` |
| `avalaible_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `fk_pup_product` `FOREIGN KEY (product_id) REFERENCES tb_products(id)`
- `fk_pup_user` `FOREIGN KEY (user_id) REFERENCES tb_users(id)`
- `tbd_products_users_providers_pkey` `PRIMARY KEY (user_id, product_id)`

**Índices**

- `CREATE INDEX idx_pup_product ON public.tbd_products_users_providers USING btree (product_id)`
- `CREATE UNIQUE INDEX tbd_products_users_providers_pkey ON public.tbd_products_users_providers USING btree (user_id, product_id)`

## tbd_return_items

**Descripción:** ?tems incluidos en devolución.
**Endpoints/servicios relacionados:** /api/v1/returns (detalle de solicitud; creaci?n transaccional)

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `integer` | No | `IDENTITY` | PK | `101` |
| `return_id` | `integer` | No | — | `tb_returns.id`, UNIQUE | `101` |
| `order_item_id` | `integer` | No | — | `tbd_order_items.id`, UNIQUE | `101` |
| `quantity` | `integer` | No | — | — | `101` |
| `item_condition` | `u3_item_condition` | Sí | — | — | — |
| `disposition` | `u3_disposition` | No | `'Pending'::u3_disposition` | — | — |
| `approved_refund_amount` | `numeric(12,2)` | No | `0.00` | — | `12.50` |
| `item_status` | `u3_return_item_status` | No | `'Requested'::u3_return_item_status` | — | — |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_return_items_quantity` `CHECK ((quantity > 0))`
- `chk_return_items_refund` `CHECK ((approved_refund_amount >= (0)::numeric))`
- `fk_ri_order_item` `FOREIGN KEY (order_item_id) REFERENCES tbd_order_items(id)`
- `fk_ri_return` `FOREIGN KEY (return_id) REFERENCES tb_returns(id)`
- `tbd_return_items_pkey` `PRIMARY KEY (id)`
- `uq_return_order_item` `UNIQUE (return_id, order_item_id)`

**Índices**

- `CREATE UNIQUE INDEX tbd_return_items_pkey ON public.tbd_return_items USING btree (id)`
- `CREATE UNIQUE INDEX uq_return_order_item ON public.tbd_return_items USING btree (return_id, order_item_id)`

## tbd_user_payment_methods

**Descripción:** M?todos de pago guardados por usuario.
**Endpoints/servicios relacionados:** /api/v1/resources/users/{userId}/payment-methods y PATCH/DELETE /api/v1/resources/users/{userId}/payment-methods/{id}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `id` | `bigint` | No | `IDENTITY` | PK | `101` |
| `user_id` | `integer` | No | — | `tb_users.id` | `101` |
| `payment_method_type_id` | `integer` | No | — | `tbc_payment_methods_types.id` | `101` |
| `provider` | `character varying(60)` | No | — | UNIQUE | `Ejemplo` |
| `provider_method_ref` | `character varying(255)` | No | — | UNIQUE | `Ejemplo` |
| `label` | `character varying(100)` | Sí | — | — | `Ejemplo` |
| `last_four` | `character(4)` | Sí | — | — | `Ejemplo` |
| `is_default` | `boolean` | No | `false` | — | `true` |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `chk_upm_last_four` `CHECK (((last_four IS NULL) OR (last_four ~ '^[0-9]{4}$'::text)))`
- `fk_upm_type` `FOREIGN KEY (payment_method_type_id) REFERENCES tbc_payment_methods_types(id)`
- `fk_upm_user` `FOREIGN KEY (user_id) REFERENCES tb_users(id)`
- `tbd_user_payment_methods_pkey` `PRIMARY KEY (id)`
- `uq_provider_method` `UNIQUE (provider, provider_method_ref)`

**Índices**

- `CREATE INDEX idx_upm_user ON public.tbd_user_payment_methods USING btree (user_id)`
- `CREATE UNIQUE INDEX tbd_user_payment_methods_pkey ON public.tbd_user_payment_methods USING btree (id)`
- `CREATE UNIQUE INDEX uq_provider_method ON public.tbd_user_payment_methods USING btree (provider, provider_method_ref)`

## tbd_users_wishlist_products

**Descripción:** Wishlist de productos por usuario.
**Endpoints/servicios relacionados:** /api/v1/wishlist, /api/v1/wishlist/{productId}

| Campo | Tipo y longitud | Admite NULL | Predeterminado o generación | Claves y referencias | Ejemplo |
|---|---|---|---|---|---|
| `user_id` | `integer` | No | — | `tb_users.id`, PK | `101` |
| `product_id` | `integer` | No | — | `tb_products.id`, PK | `101` |
| `status` | `boolean` | No | `true` | — | `true` |
| `creation_date` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |
| `last_update` | `timestamp with time zone` | No | `now()` | — | `2026-01-01T12:00:00Z` |

**Restricciones declaradas**

- `fk_wishlist_product` `FOREIGN KEY (product_id) REFERENCES tb_products(id)`
- `fk_wishlist_user` `FOREIGN KEY (user_id) REFERENCES tb_users(id)`
- `tbd_users_wishlist_products_pkey` `PRIMARY KEY (user_id, product_id)`

**Índices**

- `CREATE UNIQUE INDEX tbd_users_wishlist_products_pkey ON public.tbd_users_wishlist_products USING btree (user_id, product_id)`
