
CREATE TABLE public.meal_preferences (
  user_id uuid PRIMARY KEY,
  breakfast_start time,
  breakfast_end time,
  lunch_start time,
  lunch_end time,
  dinner_start time,
  dinner_end time,
  timezone text NOT NULL DEFAULT 'Asia/Dhaka',
  breakfast_lead_minutes integer NOT NULL DEFAULT 45,
  lunch_lead_minutes integer NOT NULL DEFAULT 60,
  dinner_lead_minutes integer NOT NULL DEFAULT 60,
  breakfast_last_sent_date date,
  lunch_last_sent_date date,
  dinner_last_sent_date date,
  enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.meal_preferences ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own meal prefs" ON public.meal_preferences
  FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users insert own meal prefs" ON public.meal_preferences
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own meal prefs" ON public.meal_preferences
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own meal prefs" ON public.meal_preferences
  FOR DELETE USING (auth.uid() = user_id);
CREATE POLICY "Admins view all meal prefs" ON public.meal_preferences
  FOR SELECT USING (has_role(auth.uid(), 'admin'::app_role));

CREATE TRIGGER meal_prefs_touch
  BEFORE UPDATE ON public.meal_preferences
  FOR EACH ROW EXECUTE FUNCTION public.touch_order_group();
