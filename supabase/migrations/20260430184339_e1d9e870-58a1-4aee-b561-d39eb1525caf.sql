
-- ============= ROLES =============
create type public.app_role as enum ('customer', 'chef');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  phone text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role app_role not null,
  unique(user_id, role)
);
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists(select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;

-- Auto-create profile + customer role on signup
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', new.raw_user_meta_data->>'full_name', split_part(new.email, '@', 1)), new.raw_user_meta_data->>'avatar_url');
  insert into public.user_roles (user_id, role) values (new.id, 'customer');
  return new;
end;
$$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ============= CHEFS =============
create table public.chefs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  name text not null,
  bio text,
  area text not null,
  bkash_number text not null,
  photo_url text,
  verified boolean not null default false,
  rating numeric(3,2) not null default 0,
  rating_count integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.chefs enable row level security;

-- ============= DISHES =============
create table public.dishes (
  id uuid primary key default gen_random_uuid(),
  chef_id uuid not null references public.chefs(id) on delete cascade,
  name text not null,
  description text,
  price integer not null,
  cuisine text,
  dietary_tags text[] not null default '{}',
  allergens text[] not null default '{}',
  photo_url text,
  daily_stock integer,
  is_available boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.dishes enable row level security;

-- ============= ORDERS =============
create type public.order_status as enum ('Placed', 'Cooking', 'On the way', 'Delivered');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  location text not null,
  trx_id text not null,
  total integer not null,
  delivery_fee integer not null default 0,
  created_at timestamptz not null default now()
);
alter table public.orders enable row level security;

create table public.order_groups (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  chef_id uuid not null references public.chefs(id) on delete restrict,
  subtotal integer not null,
  status order_status not null default 'Placed',
  updated_at timestamptz not null default now()
);
alter table public.order_groups enable row level security;

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.order_groups(id) on delete cascade,
  dish_id uuid references public.dishes(id) on delete set null,
  dish_name text not null,
  price integer not null,
  qty integer not null
);
alter table public.order_items enable row level security;

-- ============= REVIEWS =============
create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null unique references public.order_groups(id) on delete cascade,
  customer_id uuid not null references auth.users(id) on delete cascade,
  chef_id uuid not null references public.chefs(id) on delete cascade,
  rating integer not null check (rating between 1 and 5),
  comment text,
  created_at timestamptz not null default now()
);
alter table public.reviews enable row level security;

-- ============= FAVORITES =============
create table public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  dish_id uuid not null references public.dishes(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique(user_id, dish_id)
);
alter table public.favorites enable row level security;

-- ============= POLICIES =============
-- Profiles
create policy "Profiles are viewable by everyone" on public.profiles for select using (true);
create policy "Users can update own profile" on public.profiles for update using (auth.uid() = id);

-- User roles
create policy "Users can view own roles" on public.user_roles for select using (auth.uid() = user_id);
create policy "Users can insert own chef role" on public.user_roles for insert with check (auth.uid() = user_id and role = 'chef');

-- Chefs (public read)
create policy "Chefs are viewable by everyone" on public.chefs for select using (true);
create policy "Users can create own chef profile" on public.chefs for insert with check (auth.uid() = user_id);
create policy "Chefs can update own profile" on public.chefs for update using (auth.uid() = user_id);
create policy "Chefs can delete own profile" on public.chefs for delete using (auth.uid() = user_id);

-- Dishes (public read)
create policy "Dishes are viewable by everyone" on public.dishes for select using (true);
create policy "Chefs can manage own dishes" on public.dishes for all
  using (exists(select 1 from public.chefs c where c.id = dishes.chef_id and c.user_id = auth.uid()))
  with check (exists(select 1 from public.chefs c where c.id = dishes.chef_id and c.user_id = auth.uid()));

-- Orders
create policy "Customers see own orders" on public.orders for select using (auth.uid() = customer_id);
create policy "Chefs see orders for their dishes" on public.orders for select using (
  exists(select 1 from public.order_groups og join public.chefs c on c.id = og.chef_id where og.order_id = orders.id and c.user_id = auth.uid())
);
create policy "Customers can create orders" on public.orders for insert with check (auth.uid() = customer_id);

-- Order groups
create policy "Customers see own order groups" on public.order_groups for select using (
  exists(select 1 from public.orders o where o.id = order_groups.order_id and o.customer_id = auth.uid())
);
create policy "Chefs see own order groups" on public.order_groups for select using (
  exists(select 1 from public.chefs c where c.id = order_groups.chef_id and c.user_id = auth.uid())
);
create policy "Customers create order groups for own orders" on public.order_groups for insert with check (
  exists(select 1 from public.orders o where o.id = order_groups.order_id and o.customer_id = auth.uid())
);
create policy "Chefs update status of own groups" on public.order_groups for update using (
  exists(select 1 from public.chefs c where c.id = order_groups.chef_id and c.user_id = auth.uid())
);

-- Order items
create policy "Customers see own order items" on public.order_items for select using (
  exists(select 1 from public.order_groups og join public.orders o on o.id = og.order_id where og.id = order_items.group_id and o.customer_id = auth.uid())
);
create policy "Chefs see own order items" on public.order_items for select using (
  exists(select 1 from public.order_groups og join public.chefs c on c.id = og.chef_id where og.id = order_items.group_id and c.user_id = auth.uid())
);
create policy "Customers create order items for own orders" on public.order_items for insert with check (
  exists(select 1 from public.order_groups og join public.orders o on o.id = og.order_id where og.id = order_items.group_id and o.customer_id = auth.uid())
);

-- Reviews (public read)
create policy "Reviews viewable by everyone" on public.reviews for select using (true);
create policy "Customers create reviews for own delivered orders" on public.reviews for insert with check (
  auth.uid() = customer_id and exists(
    select 1 from public.order_groups og join public.orders o on o.id = og.order_id
    where og.id = reviews.group_id and o.customer_id = auth.uid() and og.status = 'Delivered'
  )
);

-- Favorites
create policy "Users see own favorites" on public.favorites for select using (auth.uid() = user_id);
create policy "Users add own favorites" on public.favorites for insert with check (auth.uid() = user_id);
create policy "Users remove own favorites" on public.favorites for delete using (auth.uid() = user_id);

-- ============= TRIGGERS =============
-- Update chef rating when review added
create or replace function public.refresh_chef_rating()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  update public.chefs set
    rating = (select coalesce(avg(rating)::numeric(3,2), 0) from public.reviews where chef_id = new.chef_id),
    rating_count = (select count(*) from public.reviews where chef_id = new.chef_id)
  where id = new.chef_id;
  return new;
end;
$$;
create trigger on_review_inserted after insert on public.reviews for each row execute function public.refresh_chef_rating();

-- Update timestamp on group status change
create or replace function public.touch_order_group()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end;
$$;
create trigger on_order_group_update before update on public.order_groups for each row execute function public.touch_order_group();

-- ============= REALTIME =============
alter publication supabase_realtime add table public.order_groups;
alter publication supabase_realtime add table public.orders;

-- ============= STORAGE =============
insert into storage.buckets (id, name, public) values ('chef-photos', 'chef-photos', true), ('dish-photos', 'dish-photos', true);

create policy "Public can view chef photos" on storage.objects for select using (bucket_id = 'chef-photos');
create policy "Authenticated users upload own chef photos" on storage.objects for insert with check (
  bucket_id = 'chef-photos' and auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "Users update own chef photos" on storage.objects for update using (
  bucket_id = 'chef-photos' and (storage.foldername(name))[1] = auth.uid()::text
);

create policy "Public can view dish photos" on storage.objects for select using (bucket_id = 'dish-photos');
create policy "Authenticated users upload own dish photos" on storage.objects for insert with check (
  bucket_id = 'dish-photos' and auth.uid() is not null and (storage.foldername(name))[1] = auth.uid()::text
);
create policy "Users update own dish photos" on storage.objects for update using (
  bucket_id = 'dish-photos' and (storage.foldername(name))[1] = auth.uid()::text
);
