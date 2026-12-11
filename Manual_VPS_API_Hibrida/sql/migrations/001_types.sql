-- ============================================================================
-- Unidad 3 · API híbrida SQL-NoSQL E-Commerce
-- 001_types.sql · Tipos enumerados adaptados de los ENUM de MySQL
-- Origen: API/Backups/Base_Final.sql (MySQL 8.0.44, base db_test)
-- Destino: PostgreSQL 16, base ecommerce_u3
--
-- Adaptación: los ENUM de MySQL se convierten en tipos ENUM nativos de
-- PostgreSQL. Los valores se conservan exactamente (incluidas mayúsculas)
-- para no alterar datos históricos ni reglas de negocio.
-- ============================================================================

DO $$
BEGIN
  CREATE TYPE u3_business_role AS ENUM
    ('superadmin', 'admin', 'seller', 'buyer', 'support', 'common');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_gender AS ENUM ('H', 'M', 'Prefiero no decirlo');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_cancellation_scope AS ENUM ('WholeOrder', 'Items');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_cancellation_status AS ENUM
    ('Requested', 'Approved', 'Rejected', 'Completed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_order_status AS ENUM
    ('Registered', 'Payed', 'Canceled', 'Delivered', 'Devolved', 'Attended', 'Sended');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_fulfillment_status AS ENUM
    ('Pending', 'Accepted', 'Preparing', 'Sent', 'Delivered', 'Canceled', 'Returned');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_transaction_type AS ENUM
    ('Authorization', 'Capture', 'Charge', 'Void', 'Refund', 'Chargeback', 'Adjustment');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_transaction_status AS ENUM ('Pending', 'Succeeded', 'Failed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_payment_status AS ENUM
    ('Pending', 'Authorized', 'Paid', 'Failed', 'Refunded', 'PartiallyRefunded');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_refund_reason AS ENUM ('Cancellation', 'Return', 'Adjustment', 'Goodwill');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_refund_status AS ENUM
    ('Pending', 'Submitted', 'Succeeded', 'Failed', 'Canceled');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_return_status AS ENUM
    ('Requested', 'Authorized', 'Rejected', 'LabelCreated', 'InTransit', 'Received',
     'Inspected', 'Approved', 'PartiallyApproved', 'Refunded', 'Closed');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_shipment_status AS ENUM
    ('Pending', 'LabelCreated', 'ReadyToShip', 'InTransit', 'OutForDelivery',
     'Delivered', 'DeliveryFailed', 'Lost', 'Returned');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_item_condition AS ENUM
    ('Unopened', 'Unused', 'Used', 'Damaged', 'Defective', 'Other');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_disposition AS ENUM
    ('Pending', 'Restock', 'Repair', 'Dispose', 'SupplierReturn');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_return_item_status AS ENUM
    ('Requested', 'Approved', 'Rejected', 'Received', 'Refunded');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_ownership_type AS ENUM ('Owner', 'Reseller', 'Distributor');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Campos lógicos de auditoría (Fase G, páginas 10-11).
DO $$
BEGIN
  CREATE TYPE u3_audit_outcome AS ENUM ('SUCCESS', 'DENIED', 'ERROR', 'PENDING');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
  CREATE TYPE u3_hybrid_status AS ENUM ('PENDING', 'SYNCED', 'FAILED', 'COMPENSATED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

COMMENT ON TYPE u3_business_role IS
  'Seis roles autenticados de negocio. not_registered no es un usuario y no recibe JWT (Fase C, pág. 5).';
COMMENT ON TYPE u3_audit_outcome IS
  'Resultado de evento de auditoría exigido en la Fase G, páginas 10-11.';
