DELETE FROM staff_users WHERE email = 'frontoffice@hotel.test';
UPDATE staff_users SET role = 'admin' WHERE role = 'front_office';
ALTER TABLE staff_users DROP CONSTRAINT IF EXISTS staff_users_role_check;
ALTER TABLE staff_users ADD CONSTRAINT staff_users_role_check
    CHECK (role IN ('admin', 'kitchen', 'housekeeping', 'runner', 'facility_guard'));
