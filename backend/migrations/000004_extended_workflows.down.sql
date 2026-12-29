ALTER TABLE facility_bookings DROP COLUMN IF EXISTS paid_at;
ALTER TABLE facility_bookings DROP CONSTRAINT IF EXISTS facility_bookings_payment_method_check;
ALTER TABLE facility_bookings DROP COLUMN IF EXISTS payment_method;
ALTER TABLE facility_bookings DROP COLUMN IF EXISTS payment_status;
ALTER TABLE facility_bookings DROP COLUMN IF EXISTS fee_amount;
ALTER TABLE facility_bookings DROP CONSTRAINT IF EXISTS facility_bookings_status_check;
ALTER TABLE facility_bookings ADD CONSTRAINT facility_bookings_status_check
    CHECK (status IN ('BOOKED', 'CHECKED_IN', 'CANCELLED', 'COMPLETED'));

ALTER TABLE orders DROP COLUMN IF EXISTS paid_at;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_payment_method_check;
ALTER TABLE orders DROP COLUMN IF EXISTS payment_method;
ALTER TABLE orders DROP COLUMN IF EXISTS payment_status;
ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_status_check
    CHECK (status IN ('PENDING', 'COOKING', 'READY', 'DELIVERED', 'DONE', 'CANCELLED'));

UPDATE order_items SET menu_item_id = NULL WHERE menu_item_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM menu_items WHERE menu_items.id = order_items.menu_item_id
);
ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_menu_item_id_fkey;
ALTER TABLE order_items ADD CONSTRAINT order_items_menu_item_id_fkey
    FOREIGN KEY (menu_item_id) REFERENCES menu_items(id);

ALTER TABLE stays DROP COLUMN IF EXISTS room_paid;

ALTER TABLE rooms DROP CONSTRAINT IF EXISTS rooms_status_check;
ALTER TABLE rooms ADD CONSTRAINT rooms_status_check
    CHECK (status IN ('VACANT', 'OCCUPIED'));
ALTER TABLE rooms DROP COLUMN IF EXISTS rate_per_night;
