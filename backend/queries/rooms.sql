-- name: ListRooms :many
SELECT id::text AS id, room_number, floor, room_type, status, created_at
FROM rooms
ORDER BY room_number;

-- name: GetRoomByID :one
SELECT id::text AS id, room_number, floor, room_type, status, created_at
FROM rooms
WHERE id = $1;

-- name: GetRoomByNumber :one
SELECT id::text AS id, room_number, floor, room_type, status, created_at
FROM rooms
WHERE room_number = $1;
