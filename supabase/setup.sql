-- ============================================================
-- CapsulePOS — Full Setup SQL
-- Paste this entire file into Supabase SQL Editor and run it.
-- ============================================================

-- ─── SCHEMA ───────────────────────────────────────────────

CREATE TABLE public.menu_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  category_id UUID REFERENCES public.menu_categories(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  price NUMERIC(10,2) NOT NULL DEFAULT 0,
  is_available BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  is_favourite BOOLEAN NOT NULL DEFAULT false,
  favourite_screen INTEGER CHECK (favourite_screen >= 1 AND favourite_screen <= 3)
);

CREATE TABLE public.restaurant_tables (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_number INTEGER NOT NULL UNIQUE,
  capacity INTEGER NOT NULL DEFAULT 4,
  status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'reserved')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  table_id UUID REFERENCES public.restaurant_tables(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
  subtotal NUMERIC(10,2) NOT NULL DEFAULT 0,
  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 5.00,
  tax_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(10,2) NOT NULL DEFAULT 0,
  total NUMERIC(10,2) NOT NULL DEFAULT 0,
  customer_name TEXT DEFAULT '',
  payment_mode TEXT NOT NULL DEFAULT 'cash',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ
);

CREATE TABLE public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID REFERENCES public.orders(id) ON DELETE CASCADE NOT NULL,
  menu_item_id UUID REFERENCES public.menu_items(id) ON DELETE SET NULL,
  item_name TEXT NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price NUMERIC(10,2) NOT NULL,
  total_price NUMERIC(10,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.ingredients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'g',
  current_stock NUMERIC NOT NULL DEFAULT 0,
  low_stock_threshold NUMERIC NOT NULL DEFAULT 10,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE TABLE public.menu_item_ingredients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
  quantity_used NUMERIC NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(menu_item_id, ingredient_id)
);

-- ─── RLS (public access — no auth required) ───────────────

ALTER TABLE public.menu_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.menu_item_ingredients ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow all access" ON public.menu_categories FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access" ON public.menu_items FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access" ON public.restaurant_tables FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access" ON public.orders FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access" ON public.order_items FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access" ON public.ingredients FOR ALL TO public USING (true) WITH CHECK (true);
CREATE POLICY "Allow all access" ON public.menu_item_ingredients FOR ALL TO public USING (true) WITH CHECK (true);

-- ─── SAMPLE DATA ──────────────────────────────────────────

-- Categories (using temp table to capture generated UUIDs for FK use)
WITH cats AS (
  INSERT INTO public.menu_categories (name) VALUES
    ('Beverages'),
    ('Biscuits'),
    ('Chinese Items'),
    ('Combinations'),
    ('Food'),
    ('North Indian'),
    ('Punjabi'),
    ('South Indian'),
    ('Tea'),
    ('Veg')
  RETURNING id, name
)
-- Menu items inserted per category using subqueries
INSERT INTO public.menu_items (category_id, name, price, is_available, is_favourite, favourite_screen)
SELECT c.id, v.name, v.price, true, v.fav, v.fscreen
FROM cats c
JOIN (VALUES
  -- Beverages
  ('Beverages',     'Cold Coffee',            60.00,  false, NULL::int),
  ('Beverages',     'Fresh Lime Soda',        40.00,  false, NULL),
  ('Beverages',     'Mango Lassi',            55.00,  false, NULL),
  -- Biscuits
  ('Biscuits',      'Marie Biscuit',          10.00,  false, NULL),
  ('Biscuits',      'Butter Biscuit',         15.00,  false, NULL),
  -- Chinese Items
  ('Chinese Items', 'Veg Fried Rice',        120.00,  false, NULL),
  ('Chinese Items', 'Veg Noodles',           110.00,  false, NULL),
  ('Chinese Items', 'Manchurian Dry',        140.00,  false, NULL),
  -- Combinations
  ('Combinations',  'Rice + Dal + Roti',     120.00,  false, NULL),
  ('Combinations',  'Thali Special',         180.00,  true,  1),
  -- Food
  ('Food',          'Roti',                   15.00,  true,  1),
  ('Food',          'Paratha',                30.00,  false, NULL),
  ('Food',          'Plain Rice',             60.00,  false, NULL),
  -- North Indian
  ('North Indian',  'Butter Naan',            35.00,  true,  1),
  ('North Indian',  'Daal Dhadka',           180.00,  true,  1),
  ('North Indian',  'Paneer Butter Masala',  220.00,  false, NULL),
  ('North Indian',  'Dal Makhani',           160.00,  false, NULL),
  -- Punjabi
  ('Punjabi',       'Sarson Ka Saag',        150.00,  false, NULL),
  ('Punjabi',       'Makki Di Roti',          25.00,  false, NULL),
  ('Punjabi',       'Amritsari Kulcha',       45.00,  false, NULL),
  -- South Indian
  ('South Indian',  'South Indian Meals',    370.00,  true,  2),
  ('South Indian',  'Masala Dosa',            80.00,  false, NULL),
  ('South Indian',  'Idli (2 pcs)',           40.00,  false, NULL),
  ('South Indian',  'Vada (2 pcs)',           50.00,  false, NULL),
  -- Tea
  ('Tea',           'Tea',                    12.00,  true,  2),
  ('Tea',           'Masala Tea',             15.00,  false, NULL),
  ('Tea',           'Ginger Tea',             15.00,  false, NULL),
  -- Veg
  ('Veg',           'Veg Curry',             100.00,  false, NULL),
  ('Veg',           'Mixed Veg',             120.00,  false, NULL),
  ('Veg',           'Aloo Gobi',              90.00,  false, NULL)
) AS v(cat_name, name, price, fav, fscreen) ON c.name = v.cat_name;

-- Restaurant tables
INSERT INTO public.restaurant_tables (table_number, capacity, status) VALUES
  (1,  4, 'available'),
  (2,  4, 'available'),
  (3,  4, 'available'),
  (4,  6, 'available'),
  (5,  6, 'available'),
  (6,  2, 'available'),
  (7,  2, 'available'),
  (8,  8, 'available'),
  (9,  4, 'available'),
  (10, 4, 'available');

-- Ingredients
INSERT INTO public.ingredients (name, unit, current_stock, low_stock_threshold) VALUES
  ('Wheat Flour',  'kg', 50,   5),
  ('Rice',         'kg', 40,   5),
  ('Milk',         'L',  20,   2),
  ('Butter',       'g',  2000, 200),
  ('Paneer',       'g',  3000, 300),
  ('Dal (Toor)',   'kg', 15,   2),
  ('Tea Leaves',   'g',  1000, 100),
  ('Sugar',        'kg', 10,   1),
  ('Oil',          'L',  15,   2),
  ('Tomato',       'kg', 8,    1),
  ('Onion',        'kg', 10,   2),
  ('Ginger',       'g',  500,  50),
  ('Garlic',       'g',  500,  50);
