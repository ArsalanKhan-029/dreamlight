import type {
  Addon,
  BlockedDate,
  Booking,
  BookingInput,
  BookingResult,
  BookingStatus,
  GalleryImage,
  SiteImage,
  Slot,
  SlotTemplate,
} from "../types";
import type { DataApi } from "./api";
import { supabase, supabaseUrl, supabaseAnonKey } from "../supabaseClient";
import { compressImage } from "../image";
import { addDays, slotsOverlap, today, validateTemplateOverlaps } from "../format";

const DEFAULT_DAILY_TEMPLATES: SlotTemplate[] = [
  { start_time: "10:00:00", end_time: "13:00:00", label: "Morning matinee", base_price: 1499 },
  { start_time: "14:00:00", end_time: "17:00:00", label: "Afternoon", base_price: 1499 },
  { start_time: "18:00:00", end_time: "21:00:00", label: "Evening (peak)", base_price: 1999 },
  { start_time: "22:00:00", end_time: "01:00:00", label: "Late night", base_price: 1299 },
];

/** Maps RPC/DB error codes to friendly, user-facing copy. */
function friendlyError(code: string | undefined, fallback: string): { code: BookingResultCode; message: string } {
  switch (code) {
    case "SLOT_TAKEN":
      return { code: "SLOT_TAKEN", message: "This slot was just booked, please pick another." };
    case "SLOT_NOT_FOUND":
      return { code: "SLOT_TAKEN", message: "That slot no longer exists. Please pick another." };
    case "SLOT_INACTIVE":
      return { code: "SLOT_TAKEN", message: "That slot is no longer available. Please pick another." };
    case "DATE_BLOCKED":
      return { code: "SLOT_TAKEN", message: "Bookings are closed for this date. Please pick another." };
    case "INVALID_NAME":
      return { code: "VALIDATION", message: "Please enter your full name." };
    case "INVALID_EMAIL":
      return { code: "VALIDATION", message: "Please enter a valid email address." };
    case "INVALID_PHONE":
      return { code: "VALIDATION", message: "Please enter a valid 10-digit Indian mobile number." };
    case "SPAM_REJECTED":
      return { code: "SPAM", message: "Submission rejected. Please try again." };
    case "NETWORK":
      return { code: "NETWORK", message: "Network error — please check your connection and try again." };
    default:
      return { code: "NETWORK", message: fallback };
  }
}

type BookingResultCode = "SLOT_TAKEN" | "VALIDATION" | "NETWORK" | "SPAM";

async function fetchAddons(): Promise<Addon[]> {
  const { data, error } = await supabase().from("addons").select("*").order("sort_order");
  if (error) throw new Error(error.message);
  return (data ?? []) as Addon[];
}

const ADMIN_EMAIL = "dreamlight.theatre@gmail.com";

function loginEmail(username: string): string {
  const u = username.trim();
  if (u.includes("@")) return u.toLowerCase();
  return u.toLowerCase() === "dreamlight" ? ADMIN_EMAIL : `${u}@dreamlight.theatre`;
}

export const supabaseApi: DataApi = {
  mode: "supabase",

  async getSettings() {
    const { data, error } = await supabase().from("site_settings").select("key, value");
    if (error) throw new Error(error.message);
    const out: Record<string, string> = {};
    (data ?? []).forEach((r) => (out[r.key] = r.value));
    return out;
  },

  async getAddons() {
    return fetchAddons();
  },

  async getSlots(date: string) {
    const { data, error } = await supabase()
      .from("slots")
      .select("*")
      .eq("date", date)
      .order("start_time");
    if (error) throw new Error(error.message);
    if (data && data.length > 0) return data as Slot[];

    // If no slots exist for this date and it is in the present/future (date >= today()):
    if (date >= today()) {
      // Check if date is blocked
      const { data: blocked } = await supabase()
        .from("blocked_dates")
        .select("date")
        .eq("date", date)
        .maybeSingle();
      if (blocked) return [];

      // Auto-populate from active daily templates
      const templates = await this.getDailyTemplates();
      if (templates && templates.length > 0) {
        const rows = templates.map((t) => ({
          date,
          start_time: t.start_time,
          end_time: t.end_time,
          label: t.label || null,
          base_price: Number(t.base_price),
          is_active: true,
          is_booked: false,
        }));
        const { data: inserted, error: insertError } = await supabase()
          .from("slots")
          .insert(rows)
          .select("*")
          .order("start_time");
        if (!insertError && inserted && inserted.length > 0) {
          return inserted as Slot[];
        }
      }
    }

    return (data ?? []) as Slot[];
  },

  async getBlockedDates(from: string, to: string) {
    const { data, error } = await supabase()
      .from("blocked_dates")
      .select("*")
      .gte("date", from)
      .lte("date", to);
    if (error) throw new Error(error.message);
    return (data ?? []) as BlockedDate[];
  },

  subscribeSlots(date, onChange) {
    const channel = supabase()
      .channel(`slots-${date}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "slots", filter: `date=eq.${date}` },
        onChange
      )
      .subscribe();
    return () => {
      void supabase().removeChannel(channel);
    };
  },

  async createBooking(input: BookingInput): Promise<BookingResult> {
    const { slot, name, email, phone, addonIds, honeypot, formTs } = input;
    const { data, error } = await supabase().rpc("create_booking", {
      p_slot_id: slot.id,
      p_name: name,
      p_email: email,
      p_phone: phone,
      p_addon_ids: addonIds,
      p_honeypot: honeypot,
      p_form_ts: new Date(formTs).toISOString(),
    });

    if (error) {
      const code = (error.code ?? "") || (error.message ?? "").toUpperCase();
      const known = ["SLOT_TAKEN", "SLOT_NOT_FOUND", "SLOT_INACTIVE", "DATE_BLOCKED", "INVALID_NAME", "INVALID_EMAIL", "INVALID_PHONE", "SPAM_REJECTED"].find((k) =>
        code.includes(k) || (error.message ?? "").includes(k)
      );
      const mapped = friendlyError(known, "Booking failed — please try again.");
      return { ok: false, ...mapped };
    }

    const r = data as {
      booking_id: string;
      total_amount: number;
      status: string;
      slot_date: string;
      slot_start: string;
      slot_end: string;
      slot_label: string | null;
    };

    const addonList = (await fetchAddons()).filter((a) => addonIds.includes(a.id));
    const receipt = {
      id: r.booking_id,
      total: Number(r.total_amount),
      status: r.status,
      slot: { date: r.slot_date, start: r.slot_start, end: r.slot_end, label: r.slot_label },
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone,
      addons: addonList.map((a) => ({ name: a.name, price: Number(a.price) })),
    };

    // Best-effort confirmation email + admin notification (Edge Function; never block the user).
    void supabase()
      .functions.invoke("send-booking-email", { body: { booking: receipt } })
      .catch(() => undefined);

    return { ok: true, receipt };
  },

  async getFeaturedGallery() {
    const { data, error } = await supabase()
      .from("gallery_images")
      .select("*")
      .eq("is_featured", true)
      .order("sort_order")
      .limit(6);
    if (error) throw new Error(error.message);
    const featured = (data ?? []) as GalleryImage[];
    if (featured.length > 0) return featured;
    return supabaseApi.getAllGallery();
  },

  async getAllGallery() {
    const { data, error } = await supabase()
      .from("gallery_images")
      .select("*")
      .order("sort_order")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as GalleryImage[];
  },

  async getHeroUrl() {
    const { data } = await supabase().from("site_images").select("image_url").eq("key", "hero").maybeSingle();
    return data?.image_url ?? null;
  },

  // ── admin auth ──
  async login(username, password) {
    const { error } = await supabase().auth.signInWithPassword({
      email: loginEmail(username),
      password,
    });
    if (error) {
      if (error.message.includes("Invalid login")) {
        return { ok: false, error: "Invalid username or password." };
      }
      if (error.message.includes("rate limit") || error.message.includes("429")) {
        return { ok: false, error: "Too many attempts — please wait a minute and try again." };
      }
      return { ok: false, error: error.message };
    }
    return { ok: true };
  },
  async logout() {
    await supabase().auth.signOut();
  },
  async getSession() {
    const { data } = await supabase().auth.getSession();
    return { loggedIn: Boolean(data.session) };
  },
  subscribeAuth(cb) {
    const { data } = supabase().auth.onAuthStateChange((_event, session) => {
      cb({ loggedIn: Boolean(session) });
    });
    return () => data.subscription.unsubscribe();
  },

  // ── slots (admin sees everything via is_admin() RLS) ──
  async adminGetSlots() {
    const { data, error } = await supabase()
      .from("slots")
      .select("*")
      .gte("date", today())
      .order("date")
      .order("start_time")
      .limit(500);
    if (error) throw new Error(error.message);
    return (data ?? []) as Slot[];
  },

  async getDailyTemplates() {
    const { data } = await supabase()
      .from("site_settings")
      .select("value")
      .eq("key", "daily_slot_templates")
      .maybeSingle();
    if (!data?.value) return DEFAULT_DAILY_TEMPLATES;
    try {
      const parsed = JSON.parse(data.value);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as SlotTemplate[];
      }
    } catch {
      /* fallback */
    }
    return DEFAULT_DAILY_TEMPLATES;
  },

  async saveDailyScheduleAndPropagate(templates: SlotTemplate[], daysCount = 60) {
    const validation = validateTemplateOverlaps(templates);
    if (validation.hasOverlap) {
      return { count: 0, error: validation.message || "Overlapping slot timings detected." };
    }

    // 1. Save templates to site_settings
    const { error: settingError } = await supabase()
      .from("site_settings")
      .upsert(
        { key: "daily_slot_templates", value: JSON.stringify(templates) },
        { onConflict: "key" }
      );
    if (settingError) return { count: 0, error: settingError.message };

    const startDate = today();
    const endDate = addDays(startDate, daysCount);

    // 2. Query booked slots in range to preserve them
    const { data: bookedSlots, error: bookedError } = await supabase()
      .from("slots")
      .select("*")
      .gte("date", startDate)
      .lte("date", endDate)
      .eq("is_booked", true);
    if (bookedError) return { count: 0, error: bookedError.message };

    // 3. Delete unbooked slots in range
    const { error: deleteError } = await supabase()
      .from("slots")
      .delete()
      .gte("date", startDate)
      .lte("date", endDate)
      .eq("is_booked", false);
    if (deleteError) return { count: 0, error: deleteError.message };

    // 4. Query blocked dates in range to avoid creating slots on blocked days
    const { data: blockedDays } = await supabase()
      .from("blocked_dates")
      .select("date")
      .gte("date", startDate)
      .lte("date", endDate);
    const blockedSet = new Set((blockedDays ?? []).map((b) => b.date));

    // Group booked slots by date
    const bookedByDate = new Map<string, Slot[]>();
    for (const bs of bookedSlots ?? []) {
      const list = bookedByDate.get(bs.date) ?? [];
      list.push(bs as Slot);
      bookedByDate.set(bs.date, list);
    }

    // 5. Generate new slots for all dates, skipping booked conflicts and blocked dates
    const insertRows: Array<{
      date: string;
      start_time: string;
      end_time: string;
      label: string | null;
      base_price: number;
      is_active: boolean;
      is_booked: boolean;
    }> = [];

    for (let d = startDate; d <= endDate; d = addDays(d, 1)) {
      if (blockedSet.has(d)) continue;
      const dayBooked = bookedByDate.get(d) ?? [];

      for (const t of templates) {
        // Check if this template overlaps with any existing booked slot on this date
        const conflictsWithBooked = dayBooked.some((b) =>
          slotsOverlap(t.start_time, t.end_time, b.start_time, b.end_time)
        );
        if (!conflictsWithBooked) {
          insertRows.push({
            date: d,
            start_time: t.start_time,
            end_time: t.end_time,
            label: t.label || null,
            base_price: Number(t.base_price),
            is_active: true,
            is_booked: false,
          });
        }
      }
    }

    // Insert in chunks of 200 to avoid payload limits
    let totalInserted = 0;
    const chunkSize = 200;
    for (let i = 0; i < insertRows.length; i += chunkSize) {
      const chunk = insertRows.slice(i, i + chunkSize);
      const { data, error } = await supabase().from("slots").insert(chunk).select("id");
      if (error) {
        return { count: totalInserted, error: error.message };
      }
      totalInserted += data?.length ?? 0;
    }

    return { count: totalInserted };
  },

  async saveSlot(slot) {
    const payload = { ...slot, base_price: Number(slot.base_price ?? 0) };
    const { error } = await supabase().from("slots").upsert(payload, {
      onConflict: "id",
    });
    if (error) {
      if (error.code === "23505") return { error: "A slot with this date and start time already exists." };
      return { error: error.message };
    }
    return {};
  },
  async deleteSlot(id) {
    const { error } = await supabase().from("slots").delete().eq("id", id);
    if (error) {
      if (error.code === "23503") return { error: "This slot has a booking — cancel the booking first." };
      return { error: error.message };
    }
    return {};
  },
  async generateSlots(dates, templates: SlotTemplate[]) {
    const validation = validateTemplateOverlaps(templates);
    if (validation.hasOverlap) {
      return { count: 0, error: validation.message || "Overlapping slot timings detected." };
    }
    const rows = dates.flatMap((date) =>
      templates.map((t) => ({
        date,
        start_time: t.start_time,
        end_time: t.end_time,
        label: t.label || null,
        base_price: Number(t.base_price),
        is_active: true,
        is_booked: false,
      }))
    );
    const { data, error } = await supabase()
      .from("slots")
      .upsert(rows, { onConflict: "date,start_time", ignoreDuplicates: true })
      .select("id");
    if (error) return { count: 0, error: error.message };
    return { count: data?.length ?? 0 };
  },
  async getBlockedDatesAll() {
    const { data, error } = await supabase().from("blocked_dates").select("*").order("date");
    if (error) throw new Error(error.message);
    return (data ?? []) as BlockedDate[];
  },
  async saveBlockedDate(date, reason) {
    const { error } = await supabase()
      .from("blocked_dates")
      .upsert({ date, reason: reason || null }, { onConflict: "date" });
    return error ? { error: error.message } : {};
  },
  async removeBlockedDate(date) {
    const { error } = await supabase().from("blocked_dates").delete().eq("date", date);
    return error ? { error: error.message } : {};
  },

  // ── add-ons ──
  async saveAddon(addon) {
    const payload = { ...addon, price: Number(addon.price) };
    const { error } = await supabase()
      .from("addons")
      .upsert(payload, { onConflict: addon.id ? "id" : "name" });
    if (error) return { error: error.message };
    return {};
  },
  async deleteAddon(id) {
    const { error } = await supabase().from("addons").delete().eq("id", id);
    if (error) {
      if (error.code === "23503") return { error: "This add-on is used by an existing booking." };
      return { error: error.message };
    }
    return {};
  },

  // ── bookings ──
  async listBookings() {
    const { data, error } = await supabase()
      .from("bookings")
      .select(
        "*, slot:slots(*), addons:booking_addons(price_at_booking, addon:addons(name, price))"
      )
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);
    type RawBooking = Omit<Booking, "addons"> & {
      addons?: { price_at_booking: number; addon?: { name: string; price: number } }[];
    };
    const rows = (data ?? []) as unknown as RawBooking[];
    return rows.map((b) => ({
      ...b,
      addons: (b.addons ?? []).map((a) => ({
        name: a.addon?.name ?? "Add-on",
        price: Number(a.addon?.price ?? 0),
      })),
    }));
  },
  async updateBookingStatus(id, status: BookingStatus) {
    const { error } = await supabase().from("bookings").update({ status }).eq("id", id);
    return error ? { error: error.message } : {};
  },
  subscribeAllBookings(onNewBooking) {
    const channel = supabase()
      .channel("admin-realtime-bookings")
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "bookings" },
        (payload) => {
          if (payload.new) {
            onNewBooking(payload.new as Booking);
          }
        }
      )
      .subscribe();
    return () => {
      void supabase().removeChannel(channel);
    };
  },

  // ── images ──
  async getGallery() {
    const { data, error } = await supabase()
      .from("gallery_images")
      .select("*")
      .order("sort_order")
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []) as GalleryImage[];
  },
  async uploadGallery(file, caption, featured) {
    const res = await compressImage(file);
    if ("error" in res) return { error: res.error };
    const path = `gallery-${Date.now()}.${res.ext}`;
    const { error: upErr } = await supabase()
      .storage.from("gallery")
      .upload(path, res.blob, { upsert: true, contentType: res.blob.type });
    if (upErr) return { error: upErr.message };
    const pub = supabase().storage.from("gallery").getPublicUrl(path).data.publicUrl;
    const { count } = await supabase().from("gallery_images").select("id", { count: "exact", head: true });
    const { error: insErr } = await supabase().from("gallery_images").insert({
      image_url: pub,
      caption: caption || null,
      is_featured: featured,
      sort_order: count ?? 0,
    });
    return insErr ? { error: insErr.message } : {};
  },
  async updateGallery(id, patch) {
    const { error } = await supabase().from("gallery_images").update(patch).eq("id", id);
    return error ? { error: error.message } : {};
  },
  async deleteGallery(id) {
    const { data } = await supabase().from("gallery_images").select("image_url").eq("id", id).maybeSingle();
    const { error } = await supabase().from("gallery_images").delete().eq("id", id);
    if (error) return { error: error.message };
    if (data?.image_url) {
      const path = data.image_url.split("/").slice(-2).join("/");
      void supabase().storage.from("gallery").remove([path]);
    }
    return {};
  },
  async getSiteImages() {
    const { data, error } = await supabase().from("site_images").select("*");
    if (error) throw new Error(error.message);
    return (data ?? []) as SiteImage[];
  },
  async uploadSiteImage(key, file) {
    const res = await compressImage(file);
    if ("error" in res) return { error: res.error };
    const path = `site-${key}-${Date.now()}.${res.ext}`;
    const { error: upErr } = await supabase()
      .storage.from("site-images")
      .upload(path, res.blob, { upsert: true, contentType: res.blob.type });
    if (upErr) return { error: upErr.message };
    const pub = supabase().storage.from("site-images").getPublicUrl(path).data.publicUrl;
    const { error } = await supabase()
      .from("site_images")
      .upsert({ key, image_url: pub }, { onConflict: "key" });
    return error ? { error: error.message } : {};
  },
  async deleteSiteImage(key) {
    const { error } = await supabase().from("site_images").delete().eq("key", key);
    return error ? { error: error.message } : {};
  },

  // ── settings ──
  async setSetting(key, value) {
    const { error } = await supabase()
      .from("site_settings")
      .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: "key" });
    return error ? { error: error.message } : {};
  },

  // ── video storage ──
  async uploadVideo(file, onProgress) {
    if (!file.name.toLowerCase().endsWith(".mp4") && file.type !== "video/mp4") {
      return { error: "Only .mp4 video files are supported." };
    }
    const MAX_SIZE = 50 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return { error: `File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 50 MB limit.` };
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const path = `${uniqueId}-${safeName}`;

    try {
      const session = (await supabase().auth.getSession()).data.session;
      const token = session?.access_token || supabaseAnonKey;

      if (typeof XMLHttpRequest !== "undefined" && supabaseUrl && token) {
        const uploadUrl = `${supabaseUrl}/storage/v1/object/videos/${path}`;

        await new Promise<void>((resolve, reject) => {
          const xhr = new XMLHttpRequest();
          xhr.open("POST", uploadUrl);
          xhr.setRequestHeader("apikey", supabaseAnonKey || "");
          xhr.setRequestHeader("Authorization", `Bearer ${token}`);
          xhr.setRequestHeader("Content-Type", "video/mp4");
          xhr.setRequestHeader("x-upsert", "false");

          if (xhr.upload && onProgress) {
            xhr.upload.onprogress = (event) => {
              if (event.lengthComputable) {
                const percent = Math.min(100, Math.round((event.loaded / event.total) * 100));
                onProgress(percent);
              }
            };
          }

          xhr.onload = () => {
            if (xhr.status >= 200 && xhr.status < 300) {
              if (onProgress) onProgress(100);
              resolve();
            } else {
              try {
                const parsed = JSON.parse(xhr.responseText);
                reject(new Error(parsed.message || parsed.error || `Upload failed with status ${xhr.status}`));
              } catch {
                reject(new Error(`Upload failed with status ${xhr.status}: ${xhr.statusText}`));
              }
            }
          };

          xhr.onerror = () => reject(new Error("Network error during video upload."));
          xhr.onabort = () => reject(new Error("Upload aborted."));
          xhr.send(file);
        });

        const pub = supabase().storage.from("videos").getPublicUrl(path).data.publicUrl;
        return { url: pub, path };
      }
    } catch (xhrErr) {
      console.warn("XHR upload fallback to standard client:", xhrErr);
    }

    const { error: upErr } = await supabase()
      .storage.from("videos")
      .upload(path, file, { contentType: "video/mp4", upsert: false });

    if (upErr) return { error: upErr.message };
    if (onProgress) onProgress(100);
    const pub = supabase().storage.from("videos").getPublicUrl(path).data.publicUrl;
    return { url: pub, path };
  },

  async deleteStoredVideo(path) {
    if (!path) return {};
    try {
      const cleanPath = path.replace(/^videos\//, "").trim();
      if (!cleanPath) return {};
      const { error } = await supabase().storage.from("videos").remove([cleanPath]);
      if (error) {
        console.error("Failed to delete video from Supabase Storage:", cleanPath, error);
        return { error: error.message };
      }
      return {};
    } catch (err) {
      console.error("Exception deleting video from storage:", path, err);
      return { error: err instanceof Error ? err.message : String(err) };
    }
  },
};
