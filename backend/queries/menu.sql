-- name: ListMenuItems :many
SELECT id::text AS id, name, description, category, price::float8 AS price, is_available,
       image_url, created_at
FROM menu_items
ORDER BY category, name;

-- name: GetMenuItemByID :one
SELECT id::text AS id, name, description, category, price::float8 AS price, is_available,
       image_url, created_at
FROM menu_items
WHERE id = $1;

-- name: CreateMenuItem :one
INSERT INTO menu_items (name, description, category, price, is_available, image_url)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING id::text AS id, name, description, category, price::float8 AS price, is_available,
          image_url, created_at;

-- name: UpdateMenuItem :one
UPDATE menu_items
SET name = $2, description = $3, category = $4, price = $5, is_available = $6, image_url = $7
WHERE id = $1
RETURNING id::text AS id, name, description, category, price::float8 AS price, is_available,
          image_url, created_at;

-- name: DeleteMenuItem :exec
DELETE FROM menu_items WHERE id = $1;

-- name: SetMenuItemAvailability :one
UPDATE menu_items
SET is_available = $2
WHERE id = $1
RETURNING id::text AS id, name, description, category, price::float8 AS price, is_available,
          image_url, created_at;
