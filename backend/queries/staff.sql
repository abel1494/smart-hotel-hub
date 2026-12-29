-- name: GetStaffByEmail :one
SELECT id, name, email, password_hash, role, is_active, created_at
FROM staff_users
WHERE email = $1;
