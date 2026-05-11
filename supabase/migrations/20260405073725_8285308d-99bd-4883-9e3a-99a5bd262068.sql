-- menu_categories
DROP POLICY "Staff can manage categories" ON public.menu_categories;
CREATE POLICY "Allow all access" ON public.menu_categories FOR ALL TO public USING (true) WITH CHECK (true);

-- menu_items
DROP POLICY "Staff can manage menu items" ON public.menu_items;
CREATE POLICY "Allow all access" ON public.menu_items FOR ALL TO public USING (true) WITH CHECK (true);

-- order_items
DROP POLICY "Staff can manage order items" ON public.order_items;
CREATE POLICY "Allow all access" ON public.order_items FOR ALL TO public USING (true) WITH CHECK (true);

-- orders
DROP POLICY "Staff can manage orders" ON public.orders;
CREATE POLICY "Allow all access" ON public.orders FOR ALL TO public USING (true) WITH CHECK (true);

-- restaurant_tables
DROP POLICY "Staff can manage tables" ON public.restaurant_tables;
CREATE POLICY "Allow all access" ON public.restaurant_tables FOR ALL TO public USING (true) WITH CHECK (true);