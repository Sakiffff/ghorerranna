CREATE OR REPLACE FUNCTION public.guess_meal_collection(_name text, _description text DEFAULT NULL, _cuisine text DEFAULT NULL, _meal_type text DEFAULT NULL)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  hay text := lower(coalesce(_name,'') || ' ' || coalesce(_description,'') || ' ' || coalesce(_cuisine,''));
  mt text := lower(coalesce(_meal_type,''));
  s_dessert numeric := 0;
  s_snack numeric := 0;
  s_breakfast numeric := 0;
  s_main numeric := 0;
  k text;
BEGIN
  FOREACH k IN ARRAY ARRAY['dessert','sweet','mishti','misti','মিষ্টি','doi','দই','payesh','পায়েস','firni','kheer','halua','halwa','হালুয়া','roshogolla','rasgulla','rosogolla','রসগোল্লা','rasmalai','sondesh','shondesh','সন্দেশ','chomchom','jilapi','jalebi','pitha','পিঠা','cake','কেক','pastry','cupcake','brownie','pudding','custard','falooda','ice cream','kulfi','laddu','malpua','shemai','semai','সেমাই','cheesecake','chocolate','mousse','donut','doughnut'] LOOP
    IF position(k in hay) > 0 THEN s_dessert := s_dessert + 3; END IF;
  END LOOP;
  FOREACH k IN ARRAY ARRAY['snack','nasta','nashta','নাস্তা','singara','shingara','সিঙ্গাড়া','samosa','সমুচা','piyaju','পিঁয়াজু','beguni','বেগুনি','chop','চপ','pakora','fuchka','ফুচকা','chatpati','chotpoti','চটপটি','jhalmuri','muri','মুড়ি','chanachur','fries','chicken fry','nuggets','wings','burger','বার্গার','sandwich','স্যান্ডউইচ','roll','রোল','shawarma','momo','spring roll','pizza','toast','puri','পুরি','cutlet','chowmein','chow mein','noodles','popcorn','sausage','coffee','juice','borhani','lassi','sharbat'] LOOP
    IF position(k in hay) > 0 THEN s_snack := s_snack + 2.5; END IF;
  END LOOP;
  FOREACH k IN ARRAY ARRAY['breakfast','shokaler','sokaler','সকালের','নাশতা','paratha','porota','parota','পরোটা','roti','ruti','রুটি','luchi','লুচি','naan','নান','bhaji','ভাজি','dim','ডিম','egg','omelette','omelet','suji','সুজি','semolina','chira','চিড়া','panta','পান্তা','cha','চা','tea','porridge','oats','pancake','jam','cornflakes'] LOOP
    IF position(k in hay) > 0 THEN s_breakfast := s_breakfast + 2; END IF;
  END LOOP;
  FOREACH k IN ARRAY ARRAY['biriyani','biryani','বিরিয়ানি','kacchi','কাচ্চি','tehari','তেহারি','polao','pulao','পোলাও','morog','bhat','ভাত','rice','khichuri','খিচুড়ি','maach','মাছ','fish','ilish','ইলিশ','chingri','চিংড়ি','shutki','gosht','গোশত','beef','mutton','murgi','মুরগি','chicken','curry','kari','daal','ডাল','dal','bhorta','ভর্তা','shobji','সবজি','rezala','korma','kalo bhuna','haleem','nehari','paya','kebab','kabab','roast','thali','meal','platter','lunch','dinner','dupurer','raater','দুপুরের','রাতের','shorshe','vuna','bhuna'] LOOP
    IF position(k in hay) > 0 THEN s_main := s_main + 2; END IF;
  END LOOP;

  IF mt = 'breakfast' THEN s_breakfast := s_breakfast + 4; END IF;
  IF mt = 'snack' THEN s_snack := s_snack + 4; END IF;
  IF mt IN ('lunch','dinner') THEN s_main := s_main + 4; END IF;

  IF greatest(s_dessert, s_snack, s_breakfast, s_main) <= 0 THEN
    RETURN 'Lunch & Dinner';
  END IF;
  IF s_dessert >= s_snack AND s_dessert >= s_breakfast AND s_dessert >= s_main THEN RETURN 'Desserts'; END IF;
  IF s_snack >= s_breakfast AND s_snack >= s_main THEN RETURN 'Snacks'; END IF;
  IF s_breakfast >= s_main THEN RETURN 'Breakfast'; END IF;
  RETURN 'Lunch & Dinner';
END;
$$;

CREATE OR REPLACE FUNCTION public.dishes_ensure_meal_collection()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.meal_collection IS NULL OR NEW.meal_collection NOT IN ('Breakfast','Lunch & Dinner','Snacks','Desserts') THEN
    NEW.meal_collection := public.guess_meal_collection(NEW.name, NEW.description, NEW.cuisine, NEW.meal_type);
    NEW.meal_collection_source := 'keyword-db';
    NEW.meal_collection_confidence := coalesce(NEW.meal_collection_confidence, 0.4);
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_dishes_ensure_meal_collection ON public.dishes;
CREATE TRIGGER trg_dishes_ensure_meal_collection
BEFORE INSERT OR UPDATE OF name, description, cuisine, meal_type, meal_collection ON public.dishes
FOR EACH ROW EXECUTE FUNCTION public.dishes_ensure_meal_collection();

UPDATE public.dishes
SET meal_collection = public.guess_meal_collection(name, description, cuisine, meal_type),
    meal_collection_source = 'keyword-db',
    meal_collection_confidence = coalesce(meal_collection_confidence, 0.4)
WHERE meal_collection IS NULL
   OR meal_collection NOT IN ('Breakfast','Lunch & Dinner','Snacks','Desserts');