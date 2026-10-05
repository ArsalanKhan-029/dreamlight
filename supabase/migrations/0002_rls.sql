-- Dreamlight — Row Level Security on every table
-- Public: read-only. Admin (dreamlight@dreamlight.admin): full access.
-- Writes from customers happen ONLY through the security-definer create_booking() RPC.

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce(auth.jwt() ->> 'email', '') = 'dreamlight@dreamlight.admin';
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to anon, authenticated;

-- ─────────────────────────────────────────────
-- Enable RLS everywhere
-- ─────────────────────────────────────────────
alter table public.slots          enable row level security;
alter table public.blocked_dates  enable row level security;
alter table public.addons         enable row level security;
alter table public.bookings       enable row level security;
alter table public.booking_addons enable row level security;
alter table public.gallery_images enable row level security;
alter table public.site_images    enable row level security;
alter table public.site_settings  enable row level security;

-- ─────────────────────────────────────────────
-- slots: public reads active, non-booked-date rows; admin manages
-- ─────────────────────────────────────────────
drop policy if exists "slots_public_read" on public.slots;
create policy "slots_public_read" on public.slots
  for select using (is_admin() or (is_active and date >= current_date));

drop policy if exists "slots_admin_all" on public.slots;
create policy "slots_admin_all" on public.slots
  for all using (is_admin()) with check (is_admin());

-- ─────────────────────────────────────────────
-- blocked_dates
-- ─────────────────────────────────────────────
drop policy if exists "blocked_public_read" on public.blocked_dates;
create policy "blocked_public_read" on public.blocked_dates
  for select using (true);

drop policy if exists "blocked_admin_all" on public.blocked_dates;
create policy "blocked_admin_all" on public.blocked_dates
  for all using (is_admin()) with check (is_admin());

-- ─────────────────────────────────────────────
-- addons: public reads active; admin manages
-- ─────────────────────────────────────────────
drop policy if exists "addons_public_read" on public.addons;
create policy "addons_public_read" on public.addons
  for select using (is_admin() or is_active);

drop policy if exists "addons_admin_all" on public.addons;
create policy "addons_admin_all" on public.addons
  for all using (is_admin()) with check (is_admin());

-- ─────────────────────────────────────────────
-- bookings: no anon access at all — created via RPC, read/managed by admin
-- ─────────────────────────────────────────────
drop policy if exists "bookings_admin_all" on public.bookings;
create policy "bookings_admin_all" on public.bookings
  for all using (is_admin()) with check (is_admin());

-- ─────────────────────────────────────────────
-- booking_addons
-- ─────────────────────────────────────────────
drop policy if exists "booking_addons_admin_all" on public.booking_addons;
create policy "booking_addons_admin_all" on public.booking_addons
  for all using (is_admin()) with check (is_admin());

-- ─────────────────────────────────────────────
-- gallery_images / site_images / site_settings: public read, admin write
-- ─────────────────────────────────────────────
drop policy if exists "gallery_public_read" on public.gallery_images;
create policy "gallery_public_read" on public.gallery_images
  for select using (true);

drop policy if exists "gallery_admin_all" on public.gallery_images;
create policy "gallery_admin_all" on public.gallery_images
  for all using (is_admin()) with check (is_admin());

drop policy if exists "site_images_public_read" on public.site_images;
create policy "site_images_public_read" on public.site_images
  for select using (true);

drop policy if exists "site_images_admin_all" on public.site_images;
create policy "site_images_admin_all" on public.site_images
  for all using (is_admin()) with check (is_admin());

drop policy if exists "settings_public_read" on public.site_settings;
create policy "settings_public_read" on public.site_settings
  for select using (true);

drop policy if exists "settings_admin_all" on public.site_settings;
create policy "settings_admin_all" on public.site_settings
  for all using (is_admin()) with check (is_admin());

-- ─────────────────────────────────────────────
-- Storage: public read, admin-only write
-- ─────────────────────────────────────────────
drop policy if exists "storage_public_read" on storage.objects;
create policy "storage_public_read" on storage.objects
  for select using (bucket_id in ('gallery', 'site-images', 'videos'));

drop policy if exists "storage_admin_write" on storage.objects;
create policy "storage_admin_write" on storage.objects
  for insert with check (bucket_id in ('gallery', 'site-images', 'videos') and public.is_admin());

drop policy if exists "storage_admin_update" on storage.objects;
create policy "storage_admin_update" on storage.objects
  for update using (bucket_id in ('gallery', 'site-images', 'videos') and public.is_admin());

drop policy if exists "storage_admin_delete" on storage.objects;
create policy "storage_admin_delete" on storage.objects
  for delete using (bucket_id in ('gallery', 'site-images', 'videos') and public.is_admin());
