# Dreamlight Admin Guide

Your dashboard lives at **`yourdomain.com/admin`**. Sign in with username **dreamlight** and
your password. Change the password right after launch. The dashboard has five tabs across the
top; everything saves instantly.

---

## 1. Images

**Hero Banner** — the big background photo at the very top of the home page.
Click *Choose image* (or drag a file onto the box) → add a caption if you like → **Save**.
JPG, PNG or WebP up to 5 MB; images are compressed automatically. *Remove* clears it and
returns to the default photo.

**Gallery photos** — one list powers both galleries:

- **Featured** (star button) → the 5–6 photos in *See the Gallery in Action* on the home page.
- **All photos** → the *View Full Gallery* page. Tick "Show in featured section" at upload time
  to appear in both.

Other controls: click a caption to edit it, ↑/↓ arrows reorder photos, 🗑 deletes (ask for
confirmation first). Tip: keep 5–6 stars ticked so the home page preview looks full.

## 2. Slots & timings

**Generate slots** — pick a date range and adjust the daily template rows (start time, price).
Each row creates a 3-hour slot; the button fills any missing slots in that range. Existing
slots are never overwritten.

**Upcoming slots** — edit any price inline (click the number, tab out), toggle **Active/Disabled**
(a disabled slot disappears from the booking flow), delete with 🗑. **Booked** badge = a
customer holds that slot.

**Block a date** — holidays, maintenance, private hire. Blocked dates can't be booked anywhere.
Unblock with ✕.

## 3. Add-ons & pricing

Edit any name, price or description directly in the list — changes appear instantly in step 3
of the booking flow. **Active/Hidden** toggles whether customers see an add-on (hidden add-ons
stay on past bookings). *Delete* removes it (blocked if a booking already used it).
The **Add a new add-on** card on the right creates extras like "Balloon arch".

## 4. Customers / Bookings

- **Search** by name, phone or email; filter by **status** and **date**; *Clear* resets.
- **Confirm** = booking is locked in; **Cancel** = frees the slot for others immediately.
- Click any phone number to open a **WhatsApp chat** with that customer.
- **Export CSV** downloads the currently filtered list (for Excel / accounting).
- Header counts show pending vs confirmed vs cancelled.

## 5. Site settings

| Field | What it controls |
| --- | --- |
| Floating video URL | The small draggable video bottom-right. YouTube or `.mp4` link. Empty = hidden. |
| Call-to-book number | The *Call to Book* button (`+91...` format). |
| WhatsApp number | Floating WhatsApp button + booking confirmation messages (`91...`). |
| Instagram URL | Floating Instagram button. |
| Google Maps link | Floating location button. |

Press **Save all settings** — the public site updates immediately.

---

### Security notes

- `/admin` is marked `noindex` (search engines ignore it) and sits behind Supabase Auth with
  row-level security: even with the admin keys, only your account can write.
- Five wrong passwords lock the login for 15 minutes.
- Need to reset the password? Re-run `supabase/setup_admin.sql` with a new value (it updates
  the existing user), or ask your developer.
