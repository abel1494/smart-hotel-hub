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

-- name: CreateRoom :one
INSERT INTO rooms (room_number, floor, room_type, rate_per_night, status)
VALUES ($1, $2, $3, $4, 'VACANT')
RETURNING id::text AS id, room_number, floor, room_type, status,
          rate_per_night::float8 AS rate_per_night, created_at;

-- name: UpdateRoom :one
UPDATE rooms
SET room_number = $2,
    floor = $3,
    room_type = $4,
    rate_per_night = $5
WHERE id = $1
RETURNING id::text AS id, room_number, floor, room_type, status,
          rate_per_night::float8 AS rate_per_night, created_at;
