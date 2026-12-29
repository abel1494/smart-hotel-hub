-- name: ListRooms :many
SELECT id::text AS id, room_number, floor, room_type, status,
       rate_per_night::float8 AS rate_per_night, created_at
FROM rooms
ORDER BY room_number;

-- name: GetRoomByID :one
SELECT id::text AS id, room_number, floor, room_type, status,
       rate_per_night::float8 AS rate_per_night, created_at
FROM rooms
WHERE id = $1;

-- name: GetRoomByNumber :one
SELECT id::text AS id, room_number, floor, room_type, status,
       rate_per_night::float8 AS rate_per_night, created_at
FROM rooms
WHERE room_number = $1;

-- name: UpdateRoomStatus :one
UPDATE rooms
SET status = $2
WHERE id = $1
RETURNING id::text AS id, room_number, floor, room_type, status,
          rate_per_night::float8 AS rate_per_night, created_at;
