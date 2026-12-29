-- name: CreateStay :one
INSERT INTO stays (room_id, guest_name, guest_email, session_token, pin_hash, expected_checkout_at, room_paid)
VALUES ($1, $2, $3, $4, $5, $6, $7)
RETURNING id::text AS id, room_id::text AS room_id, guest_name, guest_email, session_token,
          status, checked_in_at, expected_checkout_at, checked_out_at, room_paid, created_at;

-- name: GetStayByID :one
SELECT s.id::text AS id, s.room_id::text AS room_id, s.guest_name, s.guest_email, s.session_token,
       s.status, s.checked_in_at, s.expected_checkout_at, s.checked_out_at, s.room_paid, s.created_at,
       r.room_number, r.rate_per_night::float8 AS room_rate_per_night
FROM stays s
JOIN rooms r ON r.id = s.room_id
WHERE s.id = $1;

-- name: GetActiveStayByRoomID :one
SELECT s.id::text AS id, s.room_id::text AS room_id, s.guest_name, s.guest_email, s.session_token,
       s.status, s.checked_in_at, s.expected_checkout_at, s.checked_out_at, s.room_paid, s.created_at,
       r.room_number, r.rate_per_night::float8 AS room_rate_per_night
FROM stays s
JOIN rooms r ON r.id = s.room_id
WHERE s.room_id = $1 AND s.status = 'ACTIVE';

-- name: MarkStayCheckedOut :one
UPDATE stays
SET status = 'CHECKED_OUT', checked_out_at = now()
WHERE id = $1 AND status = 'ACTIVE'
RETURNING id::text AS id, room_id::text AS room_id, guest_name, guest_email, session_token,
          status, checked_in_at, expected_checkout_at, checked_out_at, room_paid, created_at;

-- name: MarkStayRoomPaid :exec
UPDATE stays SET room_paid = TRUE WHERE id = $1;

-- name: ListActiveOrdersForStay :many
SELECT id::text AS id, stay_id::text AS stay_id, room_id::text AS room_id, type, status, note,
       total_amount::float8 AS total_amount, payment_status, payment_method, paid_at, created_at, updated_at
FROM orders
WHERE stay_id = $1 AND status IN ('PENDING', 'COOKING')
ORDER BY created_at ASC;

-- name: CancelActiveOrdersForStay :many
UPDATE orders
SET status = 'CANCELLED', updated_at = now()
WHERE stay_id = $1 AND status IN ('PENDING', 'COOKING')
RETURNING id::text AS id, room_id::text AS room_id, type, status, note,
          total_amount::float8 AS total_amount, payment_status, created_at;

-- name: MarkStayOrdersPaid :many
UPDATE orders
SET payment_status = 'PAID', payment_method = $2, paid_at = now()
WHERE stay_id = $1 AND payment_status = 'UNPAID' AND status <> 'CANCELLED'
RETURNING id::text AS id, total_amount::float8 AS total_amount;

-- name: ListOrdersByStayID :many
SELECT o.id::text AS id, o.stay_id::text AS stay_id, o.room_id::text AS room_id, o.type, o.status,
       o.note, o.total_amount::float8 AS total_amount, o.payment_status, o.payment_method, o.paid_at,
       o.created_at, o.updated_at, r.room_number, s.guest_name
FROM orders o
JOIN rooms r ON r.id = o.room_id
JOIN stays s ON s.id = o.stay_id
WHERE o.stay_id = $1
ORDER BY o.created_at ASC;

-- name: MarkStayFacilityBookingsPaid :many
UPDATE facility_bookings
SET payment_status = 'PAID', payment_method = $2, paid_at = now()
WHERE stay_id = $1 AND payment_status = 'UNPAID' AND status <> 'CANCELLED'
RETURNING id::text AS id, fee_amount::float8 AS fee_amount;

-- name: ListActiveStays :many
SELECT s.id::text AS id, s.room_id::text AS room_id, s.guest_name, s.guest_email,
       s.status, s.checked_in_at, s.expected_checkout_at, s.room_paid, s.created_at,
       r.room_number, r.floor, r.room_type, r.status AS room_status,
       r.rate_per_night::float8 AS room_rate_per_night
FROM stays s
JOIN rooms r ON r.id = s.room_id
WHERE s.status = 'ACTIVE'
ORDER BY r.room_number;
