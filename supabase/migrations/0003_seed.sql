-- Dreamlight — seed data: 3 add-ons, 7 days of sample slots, site settings

-- ─────────────────────────────────────────────
-- Add-ons (admin can edit names/prices any time)
-- ─────────────────────────────────────────────
insert into public.addons (name, description, price, is_active, sort_order) values
  ('Decoration', 'Balloons, banners and fairy lights themed for your celebration.', 499, true, 1),
  ('Cake',       'Half-kg chocolate truffle cake with candles and cutter.',          399, true, 2),
  ('Fog',        'Dramatic low-lying fog effect for your entry and dance floor.',   799, true, 3)
on conflict (name) do nothing;

-- ─────────────────────────────────────────────
-- Site settings
-- ─────────────────────────────────────────────
insert into public.site_settings (key, value) values
  ('video_url',     ''),                                                                 -- empty = floating video hidden
  ('call_number',   '+919381451194'),
  ('whatsapp_number','919381451194'),
  ('instagram_url', 'https://www.instagram.com/dreamlightpravitetheater/'),
  ('maps_url',      'https://www.google.com/maps/search/?api=1&query=post+office+Kapala+nagar+Hydershakote+Sun+City+Hyderabad+Telangana+500091')
on conflict (key) do nothing;

-- ─────────────────────────────────────────────
-- Sample slots: 3-hour slots for the next 7 days
--   10:00 morning matinee, 14:00 afternoon, 18:00 evening (peak), 22:00 night
-- ─────────────────────────────────────────────
insert into public.slots (date, start_time, end_time, label, base_price)
select
  d::date,
  t.start_time,
  t.start_time + interval '3 hours',
  t.label,
  t.base_price
from generate_series(current_date, current_date + interval '6 days', interval '1 day') as d
cross join (
  values
    ('10:00:00'::time, 'Morning matinee', 1499::numeric),
    ('14:00:00'::time, 'Afternoon',       1499::numeric),
    ('18:00:00'::time, 'Evening (peak)',  1999::numeric),
    ('22:00:00'::time, 'Late night',      1299::numeric)
) as t(start_time, label, base_price)
on conflict (date, start_time) do nothing;
