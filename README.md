# Dreamlight — Private Theatre Slot Booking

A professional, mobile-first website for a private theatre in Hyderabad: public marketing site,
a 4-step slot-booking flow with live availability, a floating video window and contact widget,
and a simple admin dashboard. Built with **React + Vite + TypeScript + Tailwind CSS v4** and
**Supabase** (Postgres, Auth, Storage, RLS, Realtime, Edge Functions).

## Feature checklist

**Public site**
- Fixed navbar: logo, Home / Gallery / Contact, primary **Book Your Slot** button, and **Call to Book**
  (`tel:` link using the admin's phone number from `site_settings`, default +91 93814 51194).
- Home: hero (admin-managed image + Book Your Slot CTA) → how it works (pick slot → details →
  add-ons) → *See the Gallery in Action* (only featured 5–6 images) → rules/capacity info →
  testimonials → FAQ → footer.
- **View Full Gallery** → `/gallery` with every admin-uploaded image, lazy-loaded, lightbox with
  next/prev/close (keyboard: ←/→/Esc).
- Fixed contact widget (bottom-right, every page): WhatsApp → `wa.me/919381451194`, Instagram,
  Location → Google Maps, compact icons with hover labels, stacked neatly on mobile.
- Floating video window (bottom-right): draggable (mouse + touch), close ✕ (remembered for the
  session), minimize/restore, muted autoplay with unmute. YouTube or direct `.mp4` from
  `site_settings.video_url`; hidden when empty. Defaults sit clear of the contact widget.
- **Booking modal** (from any Book Your Slot CTA), 4-step stepper:
  1. Select date + slot — Available vs Booked badges, prices shown, **Supabase Realtime** updates
     (a slot taken elsewhere becomes unavailable instantly and your selection is cleared with a message).
  2. Details — name, email, 10-digit Indian mobile validation.
  3. Add-ons — Decoration / Cake / Fog from the database (admin-editable).
  4. Review & confirm — summary + live total; success screen with booking ID and
     **Confirm on WhatsApp** (pre-filled message to the admin number).
  - **Total amount bar** always visible at the bottom-right of the popup (slot price + add-ons, live).
  - Back/Next never loses data; loading states; error handling ("This slot was just booked…").
  - Spam protection: honeypot + 3-second minimum fill time, validated again server-side in the RPC.
- SEO: meta description, Open Graph, `LocalBusiness` structured data, sitemap-friendly routes,
  image `loading="lazy"`, alt text, keyboard-navigable, 404 page, `/terms` (cancellation policy)
  and `/privacy` pages.

**Admin (`/admin`, own layout, `noindex`)**
- Login via Supabase Auth (username `dreamlight` → internal email), lockout after 5 failed
  attempts (15 min), logout, change-password guidance. Passwords are never in front-end code.
- Five tabs: **Images** (hero + gallery upload with drag-drop, compress ≤5 MB, preview before
  save, featured toggle, captions, reorder, delete), **Slots & timings** (bulk generator from a
  daily template, inline price/active edit, delete, block dates), **Add-ons & pricing**
  (names/prices/descriptions, enable/disable), **Customers** (search, status + date filters,
  one-click confirm/cancel, WhatsApp links on phone numbers, CSV export), **Site settings**
  (video URL, call number, WhatsApp, Instagram, maps).

**Backend**
- Tables: `slots`, `blocked_dates`, `bookings`, `booking_addons`, `addons`, `gallery_images`,
  `site_images`, `site_settings` — **RLS on every table** (public read, admin-only writes;
  customers book exclusively through the `create_booking()` RPC).
- **Double-booking prevented at the database level**: `SELECT … FOR UPDATE` row lock in the RPC
  + a partial unique index `bookings_active_slot_uidx` as backstop; cancelling a booking
  automatically frees the slot (trigger).
- Storage buckets `gallery` and `site-images` (public read, admin-only write).
- Realtime on `slots` (and `bookings`).
- Edge Function `send-booking-email`: confirmation to the customer + notification to the admin
  via **Resend** (needs `RESEND_API_KEY` secret — see below). Email failures never block bookings.
- Razorpay online advance payment is **behind `VITE_RAZORPAY_ENABLED`, off by default**.

## Quick start

```bash
npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # typecheck + production build to dist/
```

### Demo mode (works immediately)

If `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` are **not** set, the app runs in **demo mode**:
all data (slots, bookings, images, settings) is stored in your browser's localStorage and the
admin dashboard shows a demo banner. This lets you click through everything before the backend
exists. No credentials are embedded anywhere in the front end.

### Connecting Supabase

1. Create a project named **Dreamlight** in the **South Asia (Mumbai) — ap-south-1** region.
2. In the SQL editor, run in order:
   - `supabase/migrations/0001_schema.sql` (tables, RPC, buckets, realtime)
   - `supabase/migrations/0002_rls.sql` (RLS policies)
   - `supabase/migrations/0003_seed.sql` (3 add-ons, 7 days of sample slots, settings)
   - `supabase/setup_admin.sql` (creates the single admin user — password `dream@light`,
     change it after launch)
3. Copy `.env.example` → `.env` and fill in the project URL + **anon public** key
   (Settings → API). **Never** put the `service_role` key in the front end.
4. Deploy the email function and set its secrets:
   ```bash
   supabase functions deploy send-booking-email
   supabase secrets set RESEND_API_KEY=re_xxxxx \
     BOOKING_FROM_EMAIL=bookings@yourdomain.com \
     ADMIN_NOTIFY_EMAIL=owner@gmail.com
   ```
   You need a free **Resend API key** (resend.com) with a verified sending domain.
5. Reload the app — the demo banner disappears and everything runs against Supabase.

### Deploy

Any static host works (Vercel, Netlify, Cloudflare Pages): build command `npm run build`,
output `dist/`. Set the two `VITE_*` env vars in the host dashboard.

## Project structure

```
index.html                 SEO, OG, LocalBusiness JSON-LD
src/
  App.tsx                  Routes: /, /gallery, /terms, /privacy, /admin, 404
  components/              Navbar, Footer, ContactWidget, FloatingVideo, GalleryPreview
  components/booking/      BookingModal (4-step flow + total bar + WhatsApp success)
  pages/                   Home, GalleryPage, LegalPages, NotFound
  admin/                   AdminGate, AdminLogin, AdminDashboard + tabs/
  lib/data/                DataApi interface → supabaseApi | demoApi
  lib/                     types, format (INR/phone/time), image compression, supabase client
supabase/
  migrations/              0001 schema, 0002 RLS, 0003 seed
  setup_admin.sql          one-time admin user
  functions/               send-booking-email (Resend)
reference-site/            the original design import this UI was based on
```

## Assumptions made

- 3-hour slots; seed prices ₹1,499 (day), ₹1,999 (evening peak), ₹1,299 (late night); add-ons
  Decoration ₹499 / Cake ₹399 / Fog ₹799 — all editable in the dashboard.
- Phone +91 93814 51194, address Kapila Nagar, Hydershakote — from your brief.
- Admin username `dreamlight` maps to `dreamlight@dreamlight.admin`; RLS `is_admin()` keys off
  that email (if you change the email, update the function).
- Testimonials/FAQ are static placeholders — easy to edit in `src/pages/Home.tsx`.
- Email delivery needs a Resend API key; Razorpay needs keys + an order-creation edge function.

## What needs your input

1. **Supabase project** (Mumbai region) — the connected account currently has *no organization*,
   so it must be created in the dashboard first; then run the four SQL files above.
2. **RESEND_API_KEY** (+ verified sender domain) for booking emails.
3. **Real photos** for the gallery and hero (upload from admin → Images).
4. **Video link** (YouTube or `.mp4`) for the floating window (admin → Site settings).
5. Optional: **Razorpay** keys when you want online advance payment.
