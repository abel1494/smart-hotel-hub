ALTER TABLE staff_users DROP CONSTRAINT IF EXISTS staff_users_role_check;
ALTER TABLE staff_users ADD CONSTRAINT staff_users_role_check
    CHECK (role IN ('admin', 'front_office', 'kitchen', 'housekeeping', 'runner', 'facility_guard'));

-- Demo staff password: password123
INSERT INTO staff_users (id, name, email, password_hash, role) VALUES
    ('44444444-4444-4444-8444-444444444406', 'Front Office Staff', 'frontoffice@hotel.test', '$2a$10$3tw4RX7TQG8tMKFfd9JWV.C0Li1gmDUsGbd75R8t.ZM9LBeDbtRdG', 'front_office')
ON CONFLICT (email) DO NOTHING;
