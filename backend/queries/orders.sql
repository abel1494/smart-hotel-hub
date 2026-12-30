-- name: CreateOrder :one
INSERT INTO orders (stay_id, room_id, type, status, note, total_amount)
VALUES ($1, $2, 'food', 'PENDING', $3, $4)
RETURNING id::text AS id, stay_id::text AS stay_id, room_id::text AS room_id, type, status,
          note, total_amount::float8 AS total_amount, payment_status, payment_method, paid_at,
          created_at, updated_at;

-- name: CreateOrderItem :one
INSERT INTO order_items (order_id, menu_item_id, name, quantity, unit_price, subtotal)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING id::text AS id, order_id::text AS order_id, menu_item_id::text AS menu_item_id,
          name, quantity, unit_price::float8 AS unit_price, subtotal::float8 AS subtotal;

-- name: GetOrderByID :one
SELECT o.id::text AS id, o.stay_id::text AS stay_id, o.room_id::text AS room_id, o.type, o.status,
       o.note, o.total_amount::float8 AS total_amount, o.payment_status, o.payment_method, o.paid_at,
       o.created_at, o.updated_at, r.room_number, s.guest_name
FROM orders o
JOIN rooms r ON r.id = o.room_id
JOIN stays s ON s.id = o.stay_id
WHERE o.id = $1;

-- name: ListOrderItems :many
SELECT id::text AS id, order_id::text AS order_id, COALESCE(menu_item_id::text, '')::text AS menu_item_id,
       name, quantity, unit_price::float8 AS unit_price, subtotal::float8 AS subtotal
FROM order_items
WHERE order_id = $1
ORDER BY id;

-- name: UpdateOrderStatus :one
UPDATE orders
SET status = $2, updated_at = now()
WHERE id = $1
RETURNING id::text AS id, stay_id::text AS stay_id, room_id::text AS room_id, type, status,
          note, total_amount::float8 AS total_amount, payment_status, payment_method, paid_at,
          created_at, updated_at;

-- name: CancelOrderIfPending :one
UPDATE orders
SET status = 'CANCELLED', updated_at = now()
WHERE id = $1 AND status IN ('PENDING', 'PLACED')
RETURNING id::text AS id, stay_id::text AS stay_id, room_id::text AS room_id, type, status,
          note, total_amount::float8 AS total_amount, payment_status, payment_method, paid_at,
          created_at, updated_at;

-- name: ListOrdersByStatuses :many
SELECT o.id::text AS id, o.stay_id::text AS stay_id, o.room_id::text AS room_id, o.type, o.status,
       o.note, o.total_amount::float8 AS total_amount, o.payment_status, o.payment_method, o.paid_at,
       o.created_at, o.updated_at, r.room_number, s.guest_name
FROM orders o
JOIN rooms r ON r.id = o.room_id
JOIN stays s ON s.id = o.stay_id
WHERE o.status = ANY($1::text[])
ORDER BY o.created_at ASC;
