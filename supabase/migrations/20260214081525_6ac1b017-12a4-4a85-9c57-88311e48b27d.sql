
-- Ingredients table for raw material tracking
CREATE TABLE public.ingredients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  unit TEXT NOT NULL DEFAULT 'g',
  current_stock NUMERIC NOT NULL DEFAULT 0,
  low_stock_threshold NUMERIC NOT NULL DEFAULT 10,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can manage ingredients" ON public.ingredients FOR ALL USING (true) WITH CHECK (true);

-- Recipe: which ingredients are used per menu item
CREATE TABLE public.menu_item_ingredients (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  menu_item_id UUID NOT NULL REFERENCES public.menu_items(id) ON DELETE CASCADE,
  ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
  quantity_used NUMERIC NOT NULL DEFAULT 1,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(menu_item_id, ingredient_id)
);

ALTER TABLE public.menu_item_ingredients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can manage recipes" ON public.menu_item_ingredients FOR ALL USING (true) WITH CHECK (true);

-- Add is_favourite and favourite_screen columns to menu_items
ALTER TABLE public.menu_items ADD COLUMN is_favourite BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.menu_items ADD COLUMN favourite_screen INTEGER CHECK (favourite_screen >= 1 AND favourite_screen <= 3);
