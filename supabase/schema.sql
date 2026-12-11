create extension if not exists pgcrypto with schema extensions;

create table if not exists public.admin_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create or replace function public.is_gallo_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.admin_users
    where user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_gallo_admin() from public, anon, authenticated;
grant execute on function public.is_gallo_admin() to anon, authenticated;

create table if not exists public.menu_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (char_length(btrim(category)) between 2 and 60),
  name text not null check (char_length(btrim(name)) between 2 and 100),
  description text not null default '' check (char_length(description) <= 800),
  price numeric(10, 2) check (price is null or price >= 0),
  image_url text,
  image_note text not null default 'Foto ilustrativa' check (char_length(image_note) <= 120),
  is_published boolean not null default true,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists menu_items_unique_name_per_category
  on public.menu_items (lower(btrim(category)), lower(btrim(name)));

create table if not exists public.artists (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 100),
  bio text not null default '' check (char_length(bio) <= 1200),
  image_url text,
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  artist_id uuid references public.artists (id) on delete set null,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  starts_at timestamptz not null,
  description text not null default '' check (char_length(description) <= 1200),
  image_url text,
  status text not null default 'draft' check (status in ('draft', 'published', 'cancelled', 'completed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('platos', 'restaurante', 'eventos', 'musica')),
  image_url text not null,
  alt_text text not null check (char_length(btrim(alt_text)) between 3 and 180),
  is_illustrative boolean not null default false,
  is_published boolean not null default false,
  position integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 2 and 60),
  rating smallint not null check (rating between 1 and 5),
  comment text not null check (char_length(btrim(comment)) between 10 and 800),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  created_at timestamptz not null default now()
);

create unique index if not exists reviews_prevent_duplicate_submissions
  on public.reviews (lower(btrim(name)), md5(lower(btrim(comment))))
  where status in ('pending', 'approved');

create index if not exists events_published_schedule
  on public.events (starts_at)
  where status = 'published';

create table if not exists public.review_rate_limits (
  fingerprint_hash text primary key,
  window_started_at timestamptz not null default now(),
  attempts integer not null default 0 check (attempts >= 0)
);

create or replace function public.consume_review_rate_limit(p_fingerprint_hash text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  current_attempts integer;
begin
  insert into public.review_rate_limits (fingerprint_hash, window_started_at, attempts)
  values (p_fingerprint_hash, now(), 1)
  on conflict (fingerprint_hash) do update
  set attempts = case
        when public.review_rate_limits.window_started_at < now() - interval '1 hour' then 1
        else public.review_rate_limits.attempts + 1
      end,
      window_started_at = case
        when public.review_rate_limits.window_started_at < now() - interval '1 hour' then now()
        else public.review_rate_limits.window_started_at
      end
  returning attempts into current_attempts;

  return current_attempts <= 5;
end;
$$;

revoke all on function public.consume_review_rate_limit(text) from public, anon, authenticated;
grant execute on function public.consume_review_rate_limit(text) to service_role;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists menu_items_set_updated_at on public.menu_items;
create trigger menu_items_set_updated_at before update on public.menu_items
for each row execute function public.set_updated_at();

drop trigger if exists artists_set_updated_at on public.artists;
create trigger artists_set_updated_at before update on public.artists
for each row execute function public.set_updated_at();

drop trigger if exists events_set_updated_at on public.events;
create trigger events_set_updated_at before update on public.events
for each row execute function public.set_updated_at();

alter table public.admin_users enable row level security;
alter table public.menu_items enable row level security;
alter table public.artists enable row level security;
alter table public.events enable row level security;
alter table public.gallery_items enable row level security;
alter table public.reviews enable row level security;
alter table public.review_rate_limits enable row level security;

drop policy if exists "Admins can read their own admin record" on public.admin_users;
create policy "Admins can read their own admin record"
  on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));

drop policy if exists "Published menu is public" on public.menu_items;
create policy "Published menu is public"
  on public.menu_items for select to anon, authenticated
  using (is_published or (select public.is_gallo_admin()));

drop policy if exists "Admins manage menu" on public.menu_items;
create policy "Admins manage menu"
  on public.menu_items for all to authenticated
  using ((select public.is_gallo_admin()))
  with check ((select public.is_gallo_admin()));

drop policy if exists "Published artists are public" on public.artists;
create policy "Published artists are public"
  on public.artists for select to anon, authenticated
  using (is_published or (select public.is_gallo_admin()));

drop policy if exists "Admins manage artists" on public.artists;
create policy "Admins manage artists"
  on public.artists for all to authenticated
  using ((select public.is_gallo_admin()))
  with check ((select public.is_gallo_admin()));

drop policy if exists "Published events are public" on public.events;
create policy "Published events are public"
  on public.events for select to anon, authenticated
  using (
    status in ('published', 'completed')
    or (select public.is_gallo_admin())
  );

drop policy if exists "Admins manage events" on public.events;
create policy "Admins manage events"
  on public.events for all to authenticated
  using ((select public.is_gallo_admin()))
  with check ((select public.is_gallo_admin()));

drop policy if exists "Published gallery is public" on public.gallery_items;
create policy "Published gallery is public"
  on public.gallery_items for select to anon, authenticated
  using (is_published or (select public.is_gallo_admin()));

drop policy if exists "Admins manage gallery" on public.gallery_items;
create policy "Admins manage gallery"
  on public.gallery_items for all to authenticated
  using ((select public.is_gallo_admin()))
  with check ((select public.is_gallo_admin()));

drop policy if exists "Approved reviews are public" on public.reviews;
create policy "Approved reviews are public"
  on public.reviews for select to anon, authenticated
  using (status = 'approved' or (select public.is_gallo_admin()));

drop policy if exists "Admins moderate reviews" on public.reviews;
create policy "Admins moderate reviews"
  on public.reviews for update to authenticated
  using ((select public.is_gallo_admin()))
  with check ((select public.is_gallo_admin()));

revoke all on public.admin_users, public.review_rate_limits from anon, authenticated;
grant select on public.admin_users to authenticated;
grant select on public.menu_items, public.artists, public.events, public.gallery_items, public.reviews to anon, authenticated;
grant insert, update, delete on public.menu_items, public.artists, public.events, public.gallery_items to authenticated;
grant update on public.reviews to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('restaurant-media', 'restaurant-media', true, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Restaurant media is publicly readable" on storage.objects;
create policy "Restaurant media is publicly readable"
  on storage.objects for select to anon, authenticated
  using (bucket_id = 'restaurant-media');

drop policy if exists "Admins upload restaurant media" on storage.objects;
create policy "Admins upload restaurant media"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'restaurant-media' and (select public.is_gallo_admin()));

drop policy if exists "Admins update restaurant media" on storage.objects;
create policy "Admins update restaurant media"
  on storage.objects for update to authenticated
  using (bucket_id = 'restaurant-media' and (select public.is_gallo_admin()))
  with check (bucket_id = 'restaurant-media' and (select public.is_gallo_admin()));

drop policy if exists "Admins delete restaurant media" on storage.objects;
create policy "Admins delete restaurant media"
  on storage.objects for delete to authenticated
  using (bucket_id = 'restaurant-media' and (select public.is_gallo_admin()));
