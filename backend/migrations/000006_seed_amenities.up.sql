INSERT INTO menu_items (id, name, description, category, price, is_available) VALUES
    ('22222222-2222-4222-8222-222222222210', 'Extra Towel', 'Handuk mandi tambahan bersih', 'amenities', 0, true),
    ('22222222-2222-4222-8222-222222222211', 'Dental Kit', 'Sikat gigi dan pasta gigi', 'amenities', 0, true),
    ('22222222-2222-4222-8222-222222222212', 'Extra Pillow', 'Bantal tambahan untuk kenyamanan tidur', 'amenities', 0, true),
    ('22222222-2222-4222-8222-222222222213', 'Mineral Water (2 pcs)', 'Air mineral kemasan botol tambahan', 'amenities', 0, true),
    ('22222222-2222-4222-8222-222222222214', 'Laundry Bag', 'Tas laundry untuk layanan cuci pakaian', 'amenities', 0, true),
    ('22222222-2222-4222-8222-222222222215', 'Iron & Board', 'Pinjaman setrika dan meja setrika', 'amenities', 0, true)
ON CONFLICT (id) DO NOTHING;
