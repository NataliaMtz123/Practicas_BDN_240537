\set ON_ERROR_STOP on
-- Plan sustituido. Reproducción histórica aislada únicamente.
\if :{?permitir_fixture_historica}
\else
\echo 'Plan sustituido. No sembrar estas tablas en ecommerce.'
\quit
\endif
BEGIN;

-- Fixture académica. Cada vínculo comprador/producto se establece explícitamente aquí.
-- La orden existente es una orden de vendedor; no se inventa una orden general histórica.
CREATE TEMP TABLE demo_orders ON COMMIT DROP AS
SELECT * FROM (VALUES
    (1, 2, 1, 1, 899.00), (2, 3, 2, 2, 399.00), (3, 4, 3, 3, 3500.00),
    (4, 5, 4, 4, 15999.00), (5, 6, 5, 5, 6999.00), (6, 7, 6, 6, 4500.00),
    (7, 8, 7, 7, 1899.00), (8, 9, 8, 8, 2999.00), (9, 10, 9, 9, 199.00),
    (10, 1, 10, 10, 899.00)
) AS seed(order_id, user_id, seller_id, product_id, price);

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM demo_orders s
        LEFT JOIN public.tb_buyer_orders o ON o.id = s.order_id
        LEFT JOIN public.tb_products p ON p.id = s.product_id
        WHERE o.seller_id IS DISTINCT FROM s.seller_id
           OR o.subtotal IS DISTINCT FROM s.price
           OR p.current_price IS DISTINCT FROM s.price
           OR p.sku IS DISTINCT FROM ('PROD-' || lpad(s.product_id::text, 3, '0'))
    ) THEN RAISE EXCEPTION 'El conjunto base no coincide con el conjunto de demostración'; END IF;
    IF EXISTS (
        SELECT 1 FROM demo_orders s JOIN public.tb_order_buyers b USING (order_id)
        WHERE NOT b.demo OR b.user_id <> s.user_id
    ) OR EXISTS (
        SELECT 1 FROM demo_orders s JOIN public.tb_user_addresses a ON a.id = s.user_id
        WHERE NOT a.demo OR a.user_id <> s.user_id
    ) OR EXISTS (
        SELECT 1 FROM demo_orders s JOIN public.tb_product_reviews r ON r.id = s.order_id
        WHERE (r.order_id, r.user_id, r.product_id) IS DISTINCT FROM
              (s.order_id, s.user_id, s.product_id)
    ) OR EXISTS (
        SELECT 1 FROM demo_orders s JOIN public.tb_shipments h ON h.id = s.order_id
        WHERE (h.order_id, h.user_id, h.address_id, h.tracking_number) IS DISTINCT FROM
              (s.order_id, s.user_id, s.user_id, 'DEMO-240537-' || s.order_id)
    ) THEN RAISE EXCEPTION 'Colisión con relaciones que no pertenecen a la fixture'; END IF;
END $$;

INSERT INTO public.tb_order_buyers (order_id, user_id, demo)
SELECT order_id, user_id, true FROM demo_orders ON CONFLICT DO NOTHING;
INSERT INTO public.tb_user_addresses
    (id, user_id, street, exterior_number, neighborhood, city, state, postal_code,
     country, demo, creation_date, last_update)
SELECT user_id, user_id, 'Calle de prueba', user_id::text, 'Colonia de prueba',
       'Municipio de prueba', 'Puebla', '00000', 'MX', true,
       '2026-01-01Z'::timestamptz, '2026-01-01Z'::timestamptz
FROM demo_orders ON CONFLICT DO NOTHING;
INSERT INTO public.tb_order_items (order_id, product_id, quantity, unit_price)
SELECT order_id, product_id, 1, price FROM demo_orders ON CONFLICT DO NOTHING;

INSERT INTO public.tb_product_reviews
    (id, order_id, user_id, product_id, rating, comment, creation_date, last_update)
SELECT s.order_id, s.order_id, s.user_id, s.product_id, 5,
       'Reseña de demostración de una compra entregada',
       '2026-01-03Z'::timestamptz, '2026-01-03Z'::timestamptz
FROM demo_orders s JOIN public.tb_buyer_orders o ON o.id = s.order_id
WHERE o.fulfillment_status = 'Delivered'
ON CONFLICT DO NOTHING;

INSERT INTO public.tb_shipments
    (id, order_id, user_id, address_id, tracking_number, carrier, status, creation_date, last_update)
SELECT s.order_id, s.order_id, s.user_id, s.user_id, 'DEMO-240537-' || s.order_id,
       'Transportista de prueba',
       CASE o.fulfillment_status WHEN 'Delivered' THEN 'delivered'
           WHEN 'Sent' THEN 'in_transit' ELSE 'preparing' END,
       '2026-01-01Z'::timestamptz, '2026-01-02Z'::timestamptz
FROM demo_orders s JOIN public.tb_buyer_orders o ON o.id = s.order_id
WHERE o.fulfillment_status IN ('Preparing', 'Sent', 'Delivered')
ON CONFLICT DO NOTHING;

INSERT INTO public.tb_shipment_events (shipment_id, sequence_no, occurred_at, status)
SELECT s.id, 1, s.last_update, s.status
FROM public.tb_shipments s JOIN demo_orders d ON d.order_id = s.id
WHERE s.tracking_number = 'DEMO-240537-' || d.order_id
ON CONFLICT DO NOTHING;

-- No retroceder secuencias si ya hubo escrituras posteriores al seed.
SELECT setval('public.tb_user_addresses_id_seq',
    greatest((SELECT max(id) FROM public.tb_user_addresses),
             (SELECT last_value FROM public.tb_user_addresses_id_seq)));
SELECT setval('public.tb_product_reviews_id_seq',
    greatest((SELECT max(id) FROM public.tb_product_reviews),
             (SELECT last_value FROM public.tb_product_reviews_id_seq)));
SELECT setval('public.tb_shipments_id_seq',
    greatest((SELECT max(id) FROM public.tb_shipments),
             (SELECT last_value FROM public.tb_shipments_id_seq)));
COMMIT;
