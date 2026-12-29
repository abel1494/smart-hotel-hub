UPDATE menu_items SET category = 'beverage' WHERE category = 'amenities';
ALTER TABLE menu_items DROP CONSTRAINT IF EXISTS menu_items_category_check;
ALTER TABLE menu_items ADD CONSTRAINT menu_items_category_check
    CHECK (category IN ('food', 'beverage'));
