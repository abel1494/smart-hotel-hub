-- name: ListFacilities :many
SELECT id::text AS id, name, description, capacity, price_per_slot::float8 AS price_per_slot,
       open_time::text AS open_time, close_time::text AS close_time, slot_duration_minutes,
       is_active, created_at
FROM facilities
ORDER BY name;

-- name: GetFacilityByID :one
SELECT id::text AS id, name, description, capacity, price_per_slot::float8 AS price_per_slot,
       open_time::text AS open_time, close_time::text AS close_time, slot_duration_minutes,
       is_active, created_at
FROM facilities
WHERE id = $1;

-- name: CreateFacility :one
INSERT INTO facilities (name, description, capacity, price_per_slot, open_time, close_time,
                        slot_duration_minutes, is_active)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
RETURNING id::text AS id, name, description, capacity, price_per_slot::float8 AS price_per_slot,
          open_time::text AS open_time, close_time::text AS close_time, slot_duration_minutes,
          is_active, created_at;

-- name: UpdateFacilityActive :one
UPDATE facilities
SET is_active = $2
WHERE id = $1
RETURNING id::text AS id, name, description, capacity, price_per_slot::float8 AS price_per_slot,
          open_time::text AS open_time, close_time::text AS close_time, slot_duration_minutes,
          is_active, created_at;

-- name: CountOverlappingBookings :one
SELECT COUNT(*)::int AS count
FROM facility_bookings
WHERE facility_id = $1
  AND status IN ('BOOKED', 'CHECKED_IN', 'USED')
  AND slot_start < sqlc.arg(new_end)
  AND slot_end > sqlc.arg(new_start);

-- name: CreateFacilityBooking :one
INSERT INTO facility_bookings (facility_id, stay_id, slot_start, slot_end, qr_pass_token, status, fee_amount)
VALUES ($1, $2, $3, $4, $5, 'BOOKED', $6)
RETURNING id::text AS id, facility_id::text AS facility_id, stay_id::text AS stay_id,
          slot_start, slot_end, qr_pass_token, status, checked_in_at,
          fee_amount::float8 AS fee_amount, payment_status, payment_method, paid_at, created_at;

-- name: GetFacilityBookingByToken :one
SELECT b.id::text AS id, b.facility_id::text AS facility_id, b.stay_id::text AS stay_id,
       b.slot_start, b.slot_end, b.qr_pass_token, b.status, b.checked_in_at,
       b.fee_amount::float8 AS fee_amount, b.payment_status, b.payment_method, b.paid_at,
       b.created_at, f.name AS facility_name, s.guest_name, r.room_number
FROM facility_bookings b
JOIN facilities f ON f.id = b.facility_id
JOIN stays s ON s.id = b.stay_id
JOIN rooms r ON r.id = s.room_id
WHERE b.qr_pass_token = $1;

-- name: MarkFacilityBookingUsed :one
UPDATE facility_bookings
SET status = 'USED', checked_in_at = now()
WHERE id = $1 AND status = 'BOOKED'
RETURNING id::text AS id, facility_id::text AS facility_id, stay_id::text AS stay_id,
          slot_start, slot_end, qr_pass_token, status, checked_in_at,
          fee_amount::float8 AS fee_amount, payment_status, payment_method, paid_at, created_at;

-- name: ListFacilityBookingsByStayID :many
SELECT b.id::text AS id, b.facility_id::text AS facility_id, b.stay_id::text AS stay_id,
       b.slot_start, b.slot_end, b.qr_pass_token, b.status, b.checked_in_at,
       b.fee_amount::float8 AS fee_amount, b.payment_status, b.payment_method, b.paid_at,
       b.created_at, f.name AS facility_name
FROM facility_bookings b
JOIN facilities f ON f.id = b.facility_id
WHERE b.stay_id = $1
ORDER BY b.created_at ASC;

-- name: ListFacilityBookings :many
SELECT b.id::text AS id, b.facility_id::text AS facility_id, f.name AS facility_name,
       b.stay_id::text AS stay_id, s.guest_name, r.room_number,
       b.slot_start, b.slot_end, b.qr_pass_token, b.status, b.checked_in_at,
       b.fee_amount::float8 AS fee_amount, b.payment_status, b.payment_method,
       b.paid_at, b.created_at
FROM facility_bookings b
JOIN facilities f ON f.id = b.facility_id
JOIN stays s ON s.id = b.stay_id
JOIN rooms r ON r.id = s.room_id
ORDER BY b.slot_start DESC;

-- name: UpdateFacility :one
UPDATE facilities
SET name = $2,
    description = $3,
    capacity = $4,
    price_per_slot = $5,
    open_time = $6,
    close_time = $7,
    slot_duration_minutes = $8
WHERE id = $1
RETURNING id::text AS id, name, description, capacity, price_per_slot::float8 AS price_per_slot,
          open_time::text AS open_time, close_time::text AS close_time, slot_duration_minutes,
          is_active, created_at;
