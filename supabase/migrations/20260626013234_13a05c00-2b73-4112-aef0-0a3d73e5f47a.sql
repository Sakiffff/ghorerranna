
-- Re-publish each table with a column list that excludes sensitive fields.
ALTER PUBLICATION supabase_realtime DROP TABLE public.orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.orders
  (id, customer_id, customer_name, location, trx_id, total, delivery_fee,
   created_at, delivery_method, address_area, discount, platform_fee,
   expected_duration_min, expected_distance_km, surge_multiplier, weather_fee,
   payment_status, payment_submitted_at, payment_verified_at,
   payment_verified_by, delivery_mode);

ALTER PUBLICATION supabase_realtime DROP TABLE public.order_groups;
ALTER PUBLICATION supabase_realtime ADD TABLE public.order_groups
  (id, order_id, chef_id, subtotal, status, updated_at, rider_id,
   picked_up_at, delivered_at, offered_to, offer_round, offer_expires_at,
   batch_id, selected_rider_type, chef_earning, rider_earning,
   cancellation_reason, cancelled_by, cancelled_at, rider_hidden_at,
   pandago_order_id, pandago_status, pandago_tracking_link,
   courier_name, courier_vehicle, courier_lat, courier_lng, courier_updated_at);

ALTER PUBLICATION supabase_realtime DROP TABLE public.daily_meal_orders;
ALTER PUBLICATION supabase_realtime ADD TABLE public.daily_meal_orders
  (id, customer_id, chef_id, plan_id, plan_title, plan_description,
   price_total, duration_days, start_date, end_date, auto_renew, status,
   notes, created_at, updated_at, preferred_time, preferred_days,
   renew_notified_at, payment_status, payment_submitted_at,
   payment_verified_at, payment_verified_by, released_at);
