ALTER TABLE rooms
    ADD COLUMN rate_per_night NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (rate_per_night >= 0);

UPDATE rooms
SET rate_per_night = CASE room_type
    WHEN 'standard' THEN 650000
    WHEN 'deluxe' THEN 900000
    WHEN 'suite' THEN 1500000
    ELSE 750000
END;

ALTER TABLE rooms DROP CONSTRAINT IF EXISTS rooms_status_check;
ALTER TABLE rooms ADD CONSTRAINT rooms_status_check
    CHECK (status IN ('VACANT', 'OCCUPIED', 'CLEANING', 'AVAILABLE', 'MAINTENANCE'));

ALTER TABLE stays ADD COLUMN room_paid BOOLEAN NOT NULL DEFAULT TRUE;

ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_menu_item_id_fkey;
ALTER TABLE order_items ADD CONSTRAINT order_items_menu_item_id_fkey
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id) ON DELETE SET NULL;

ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
    CHECK (status IN ('PENDING', 'COOKING', 'READY', 'ON_THE_WAY', 'DELIVERED', 'DONE', 'CANCELLED'));

ALTER TABLE orders ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'UNPAID'
    CHECK (payment_status IN ('UNPAID', 'PAID'));
ALTER TABLE orders ADD COLUMN payment_method TEXT;
ALTER TABLE orders ADD CONSTRAINT orders_payment_method_check
    CHECK (payment_method IS NULL OR payment_method IN ('CASH', 'QRIS', 'CARD'));
ALTER TABLE orders ADD COLUMN paid_at TIMESTAMPTZ;

ALTER TABLE facility_bookings DROP CONSTRAINT IF EXISTS facility_bookings_status_check;
ALTER TABLE facility_bookings ADD CONSTRAINT facility_bookings_status_check
    CHECK (status IN ('BOOKED', 'CHECKED_IN', 'USED', 'CANCELLED', 'COMPLETED'));

ALTER TABLE facility_bookings
    ADD COLUMN fee_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (fee_amount >= 0);
ALTER TABLE facility_bookings
    ADD COLUMN payment_status TEXT NOT NULL DEFAULT 'UNPAID'
        CHECK (payment_status IN ('UNPAID', 'PAID'));
ALTER TABLE facility_bookings ADD COLUMN payment_method TEXT;
ALTER TABLE facility_bookings ADD CONSTRAINT facility_bookings_payment_method_check
    CHECK (payment_method IS NULL OR payment_method IN ('CASH', 'QRIS', 'CARD'));
ALTER TABLE facility_bookings ADD COLUMN paid_at TIMESTAMPTZ;
