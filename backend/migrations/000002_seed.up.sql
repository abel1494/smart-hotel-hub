INSERT INTO rooms (id, room_number, floor, room_type) VALUES
    ('11111111-1111-4111-8111-111111111101', '101', 1, 'standard'),
    ('11111111-1111-4111-8111-111111111102', '102', 1, 'standard'),
    ('11111111-1111-4111-8111-111111111103', '103', 1, 'deluxe'),
    ('11111111-1111-4111-8111-111111111201', '201', 2, 'deluxe'),
    ('11111111-1111-4111-8111-111111111202', '202', 2, 'suite'),
    ('11111111-1111-4111-8111-111111111203', '203', 2, 'standard')
ON CONFLICT (id) DO NOTHING;

INSERT INTO menu_items (id, name, description, category, price) VALUES
    ('22222222-2222-4222-8222-222222222201', 'Nasi Goreng Kampung', 'Nasi goreng dengan telur mata sapi, ayam suwir, dan kerupuk', 'food', 45000),
    ('22222222-2222-4222-8222-222222222202', 'Mie Goreng Spesial', 'Mie goreng dengan sayuran segar dan bakso sapi', 'food', 42000),
    ('22222222-2222-4222-8222-222222222203', 'Club Sandwich', 'Roti panggang isi ayam, telur, selada, dan tomat', 'food', 55000),
    ('22222222-2222-4222-8222-222222222204', 'Fruit Platter', 'Aneka buah musiman potong segar', 'food', 35000),
    ('22222222-2222-4222-8222-222222222205', 'Croissant Butter', 'Croissant hangat dengan mentega', 'food', 28000),
    ('22222222-2222-4222-8222-222222222206', 'Kopi Susu Gula Aren', 'Espresso dengan susu segar dan gula aren', 'beverage', 25000),
    ('22222222-2222-4222-8222-222222222207', 'Es Teh Manis', 'Teh seduh dingin dengan gula', 'beverage', 15000),
    ('22222222-2222-4222-8222-222222222208', 'Air Mineral 600ml', 'Air mineral dingin', 'beverage', 10000),
    ('22222222-2222-4222-8222-222222222209', 'Jus Jeruk Segar', 'Jus jeruk peras tanpa gula tambahan', 'beverage', 30000)
ON CONFLICT (id) DO NOTHING;

INSERT INTO facilities (id, name, description, capacity, price_per_slot, open_time, close_time, slot_duration_minutes) VALUES
    ('33333333-3333-4333-8333-333333333301', 'Meeting Pod A', 'Ruang meeting privat untuk 2-4 orang dengan layar HDMI', 1, 50000, '07:00', '22:00', 60),
    ('33333333-3333-4333-8333-333333333302', 'Co-Working Desk', 'Meja kerja bersama di area lounge dengan stopkontak dan Wi-Fi', 5, 25000, '07:00', '22:00', 60),
    ('33333333-3333-4333-8333-333333333303', 'Gym', 'Akses area fitness dengan peralatan kardio dan beban', 3, 0, '06:00', '22:00', 60)
ON CONFLICT (id) DO NOTHING;

-- Demo staff accounts share the password: password123
INSERT INTO staff_users (id, name, email, password_hash, role) VALUES
    ('44444444-4444-4444-8444-444444444401', 'Admin Front Office', 'admin@hotel.test', '$2a$10$3tw4RX7TQG8tMKFfd9JWV.C0Li1gmDUsGbd75R8t.ZM9LBeDbtRdG', 'admin'),
    ('44444444-4444-4444-8444-444444444402', 'Chef Dapur', 'kitchen@hotel.test', '$2a$10$3tw4RX7TQG8tMKFfd9JWV.C0Li1gmDUsGbd75R8t.ZM9LBeDbtRdG', 'kitchen'),
    ('44444444-4444-4444-8444-444444444403', 'Staf Housekeeping', 'housekeeping@hotel.test', '$2a$10$3tw4RX7TQG8tMKFfd9JWV.C0Li1gmDUsGbd75R8t.ZM9LBeDbtRdG', 'housekeeping'),
    ('44444444-4444-4444-8444-444444444404', 'Runner Room Service', 'runner@hotel.test', '$2a$10$3tw4RX7TQG8tMKFfd9JWV.C0Li1gmDUsGbd75R8t.ZM9LBeDbtRdG', 'runner'),
    ('44444444-4444-4444-8444-444444444405', 'Facility Guard', 'guard@hotel.test', '$2a$10$3tw4RX7TQG8tMKFfd9JWV.C0Li1gmDUsGbd75R8t.ZM9LBeDbtRdG', 'facility_guard')
ON CONFLICT (id) DO NOTHING;
