-- Dreamlight — schema, constraints, anti-double-booking logic
-- Run in the Supabase SQL editor (or `supabase db push`).

create extension if not exists pgcrypto;

-- ─────────────────────────────────────────────
-- Tables
-- ─────────────────────────────────────────────

create table if not exists public.slots (
  id          uuid primary key default gen_random_uuid(),
  date        date not null,
  start_time  time not null,
  end_time    time not null,
  label       text,
  base_price  numeric(10,2) not null default 1499 check (base_price >= 0),
  is_active   boolean not null default true,
  is_booked   boolean not null default false,
  created_at  timestamptz not null default now(),
  -- overnight slots (e.g. 22:00 → 01:00) are valid, so only reject zero-length
  check (end_time <> start_time),
  unique (date, start_time)
);

create table if not exists public.blocked_dates (
  date   date primary key,
  reason text
);

create table if not exists public.addons (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  description text,
  image_url   text,
  price       numeric(10,2) not null default 0 check (price >= 0),
  is_active   boolean not null default true,
  sort_order  int not null default 0
);

create table if not exists public.bookings (
  id            uuid primary key default gen_random_uuid(),
  slot_id       uuid not null references public.slots (id) on delete restrict,
  name          text not null check (char_length(name) between 2 and 120),
  email         text not null check (email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone         text not null check (phone ~ '^[6-9][0-9]{9}$'),
  addon_total   numeric(10,2) not null default 0,
  total_amount  numeric(10,2) not null default 0,
  status        text not null default 'pending'
                check (status in ('pending', 'confirmed', 'cancelled')),
  created_at    timestamptz not null default now()
);

-- Database-level guard: at most ONE non-cancelled booking per slot.
create unique index if not exists bookings_active_slot_uidx
  on public.bookings (slot_id)
  where status <> 'cancelled';

create table if not exists public.booking_addons (
  booking_id       uuid not null references public.bookings (id) on delete cascade,
  addon_id         uuid not null references public.addons (id) on delete restrict,
  price_at_booking numeric(10,2) not null,
  primary key (booking_id, addon_id)
);

create table if not exists public.gallery_images (
  id          uuid primary key default gen_random_uuid(),
  image_url   text not null,
  caption     text,
  sort_order  int not null default 0,
  is_featured boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists public.site_images (
  id        uuid primary key default gen_random_uuid(),
  key       text not null unique,
  image_url text not null
);

create table if not exists public.site_settings (
  key        text primary key,
  value      text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists slots_date_idx on public.slots (date);
create index if not exists gallery_sort_idx on public.gallery_images (sort_order, created_at desc);
create index if not exists bookings_created_idx on public.bookings (created_at desc);

-- ─────────────────────────────────────────────
-- Booking RPC: row lock + validation, server-priced add-ons
-- ─────────────────────────────────────────────

create or replace function public.create_booking(
  p_slot_id   uuid,
  p_name      text,
  p_email     text,
  p_phone     text,
  p_addon_ids jsonb default '[]'::jsonb,
  p_honeypot  text default null,
  p_form_ts   timestamptz default null
) returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot        public.slots%rowtype;
  v_blocked     boolean;
  v_booking     public.bookings%rowtype;
  v_addon_total numeric(10,2) := 0;
  v_addon       public.addons%rowtype;
begin
  -- Spam guards (honeypot + minimum time-to-fill)
  if p_honeypot is not null and btrim(p_honeypot) <> '' then
    raise exception 'SPAM_REJECTED';
  end if;
  if p_form_ts is not null and p_form_ts > now() - interval '3 seconds' then
    raise exception 'SPAM_REJECTED';
  end if;

  -- Validate contact details server-side
  if p_name is null or char_length(trim(p_name)) < 2 then
    raise exception 'INVALID_NAME';
  end if;
  if p_email is null or p_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'INVALID_EMAIL';
  end if;
  if p_phone is null or p_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'INVALID_PHONE';
  end if;

  -- Lock the slot row: concurrent callers serialize here.
  select * into v_slot from public.slots where id = p_slot_id for update;
  if not found then
    raise exception 'SLOT_NOT_FOUND';
  end if;

  select exists (
    select 1 from public.blocked_dates where date = v_slot.date
  ) into v_blocked;
  if v_blocked then
    raise exception 'DATE_BLOCKED';
  end if;

  if not v_slot.is_active then
    raise exception 'SLOT_INACTIVE';
  end if;
  if v_slot.is_booked or v_slot.date < current_date then
    raise exception 'SLOT_TAKEN';
  end if;

  -- Price add-ons from the database; never trust client totals.
  if p_addon_ids is not null and jsonb_typeof(p_addon_ids) = 'array' then
    for v_addon in
      select * from public.addons
      where id::text in (select jsonb_array_elements_text(p_addon_ids))
        and is_active
    loop
      v_addon_total := v_addon_total + v_addon.price;
    end loop;
  end if;

  begin
    insert into public.bookings (slot_id, name, email, phone, addon_total, total_amount, status)
    values (p_slot_id, trim(p_name), lower(trim(p_email)), p_phone,
            v_addon_total, v_slot.base_price + v_addon_total, 'pending')
    returning * into v_booking;
  exception when unique_violation then
    raise exception 'SLOT_TAKEN';
  end;

  if p_addon_ids is not null and jsonb_typeof(p_addon_ids) = 'array' then
    insert into public.booking_addons (booking_id, addon_id, price_at_booking)
    select v_booking.id, a.id, a.price
      from public.addons a
     where a.id::text in (select jsonb_array_elements_text(p_addon_ids))
       and a.is_active;
  end if;

  update public.slots set is_booked = true where id = p_slot_id;

  return jsonb_build_object(
    'booking_id', v_booking.id,
    'status', v_booking.status,
    'total_amount', v_booking.total_amount,
    'slot_date', v_slot.date,
    'slot_start', v_slot.start_time,
    'slot_end', v_slot.end_time,
    'slot_label', v_slot.label
  );
end;
$$;

revoke all on function public.create_booking(uuid, text, text, text, jsonb, text, timestamptz) from public;
grant execute on function public.create_booking(uuid, text, text, text, jsonb, text, timestamptz) to anon, authenticated;

-- Keep is_booked in sync when an admin cancels a booking.
create or replace function public.sync_slot_booked()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'UPDATE' and old.status <> 'cancelled' and new.status = 'cancelled' then
    update public.slots set is_booked = false where id = old.slot_id;
  elsif tg_op = 'DELETE' and old.status <> 'cancelled' then
    update public.slots set is_booked = false where id = old.slot_id;
  end if;
  return null;
end;
$$;

drop trigger if exists trg_sync_slot_booked on public.bookings;
create trigger trg_sync_slot_booked
  after update or delete on public.bookings
  for each row execute function public.sync_slot_booked();

-- ─────────────────────────────────────────────
-- Storage buckets
-- ─────────────────────────────────────────────
insert into storage.buckets (id, name, public)
values ('gallery', 'gallery', true), ('site-images', 'site-images', true)
on conflict (id) do nothing;

-- ─────────────────────────────────────────────
-- Realtime
-- ─────────────────────────────────────────────
do $$
begin
  alter publication supabase_realtime add table public.slots;
exception when duplicate_object then null;
end $$;
do $$
begin
  alter publication supabase_realtime add table public.bookings;
exception when duplicate_object then null;
end $$;
