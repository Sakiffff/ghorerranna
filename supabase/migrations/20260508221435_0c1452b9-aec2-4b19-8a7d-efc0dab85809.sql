-- Dish offers (limited-time discounts set by chefs)
CREATE TABLE public.dish_offers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  dish_id UUID NOT NULL,
  chef_id UUID NOT NULL,
  original_price INTEGER NOT NULL,
  offer_price INTEGER NOT NULL,
  starts_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_dish_offers_dish ON public.dish_offers(dish_id);
CREATE INDEX idx_dish_offers_active ON public.dish_offers(active, expires_at);

ALTER TABLE public.dish_offers ENABLE ROW LEVEL SECURITY;

-- Anyone can view active, non-expired offers
CREATE POLICY "Active offers viewable by everyone"
ON public.dish_offers
FOR SELECT
USING (active = true AND expires_at > now());

-- Chefs see all their offers (incl expired)
CREATE POLICY "Chefs view own offers"
ON public.dish_offers
FOR SELECT
USING (EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = dish_offers.chef_id AND c.user_id = auth.uid()));

CREATE POLICY "Chefs create own offers"
ON public.dish_offers
FOR INSERT
WITH CHECK (EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = dish_offers.chef_id AND c.user_id = auth.uid()));

CREATE POLICY "Chefs update own offers"
ON public.dish_offers
FOR UPDATE
USING (EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = dish_offers.chef_id AND c.user_id = auth.uid()));

CREATE POLICY "Chefs delete own offers"
ON public.dish_offers
FOR DELETE
USING (EXISTS (SELECT 1 FROM public.chefs c WHERE c.id = dish_offers.chef_id AND c.user_id = auth.uid()));

CREATE POLICY "Admins manage offers"
ON public.dish_offers
FOR ALL
USING (has_role(auth.uid(), 'admin'::app_role))
WITH CHECK (has_role(auth.uid(), 'admin'::app_role));