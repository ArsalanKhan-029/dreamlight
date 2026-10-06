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
import { addDays, isValidEmail, slotsOverlap, today, validateTemplateOverlaps } from "../format";
import { compressImage } from "../image";

/**
 * Demo mode: everything lives in localStorage so the full product can be
 * exercised before Supabase credentials exist. Clearly labelled in the admin.
 */

const STORE_KEY = "dl_demo_v1";
const SESSION_KEY = "dl_demo_session";

interface DemoStore {
  settings: Record<string, string>;
  addons: Addon[];
  slots: Slot[];
  blocked: BlockedDate[];
  gallery: GalleryImage[];
  siteImages: SiteImage[];
  bookings: Booking[];
}

const DEFAULT_SETTINGS: Record<string, string> = {
  video_url: "",
  call_number: "+919381451194",
  whatsapp_number: "919381451194",
  instagram_url: "https://www.instagram.com/dreamlightpravitetheater/",
  maps_url:
    "https://www.google.com/maps/search/?api=1&query=post+office+Kapala+nagar+Hydershakote+Sun+City+Hyderabad+Telangana+500091",
};

const SEED_TEMPLATES: SlotTemplate[] = [
  { start_time: "10:00:00", end_time: "13:00:00", label: "Morning matinee", base_price: 1499 },
  { start_time: "14:00:00", end_time: "17:00:00", label: "Afternoon", base_price: 1499 },
  { start_time: "18:00:00", end_time: "21:00:00", label: "Evening (peak)", base_price: 1999 },
  { start_time: "22:00:00", end_time: "01:00:00", label: "Late night", base_price: 1299 },
];

const SEED_GALLERY: { url: string; caption: string; featured: boolean }[] = [
  { url: "/gallery/gallery-birthday.png", caption: "Birthday setup with balloons and fairy lights", featured: true },
  { url: "/gallery/gallery-rose.png", caption: "Rose and violet balloon decoration", featured: true },
  { url: "/gallery/gallery-gold.png", caption: "Gold cinema celebration", featured: true },
  { url: "/gallery/gallery-lights.png", caption: "Colourful balloon and fairy light celebration", featured: true },
];

function seed(): DemoStore {
  const t0 = today();
  const slots: Slot[] = [];
  for (let d = 0; d < 14; d++) {
    const date = addDays(t0, d);
    for (const tpl of SEED_TEMPLATES) {
      slots.push({
        id: crypto.randomUUID(),
        date,
        start_time: tpl.start_time,
        end_time: tpl.end_time,
        label: tpl.label,
        base_price: tpl.base_price,
        is_active: true,
        is_booked: false,
      });
    }
  }
  return {
    settings: { ...DEFAULT_SETTINGS },
    addons: [
      {
        id: crypto.randomUUID(),
        name: "Decoration",
        description: "Balloons, banners and fairy lights themed for your celebration.",
        image_url: null,
        price: 499,
        is_active: true,
        sort_order: 1,
      },
      {
        id: crypto.randomUUID(),
        name: "Cake",
        description: "Half-kg chocolate truffle cake with candles and cutter.",
        image_url: null,
        price: 399,
        is_active: true,
        sort_order: 2,
      },
      {
        id: crypto.randomUUID(),
        name: "Fog",
        description: "Dramatic low-lying fog effect for your entry and dance floor.",
        image_url: null,
        price: 799,
        is_active: true,
        sort_order: 3,
      },
    ],
    slots,
    blocked: [],
    gallery: SEED_GALLERY.map((g, i) => ({
      id: crypto.randomUUID(),
      image_url: g.url,
      caption: g.caption,
      sort_order: i,
      is_featured: g.featured,
      created_at: new Date(Date.now() - (SEED_GALLERY.length - i) * 86400000).toISOString(),
    })),
    siteImages: [],
    bookings: [],
  };
}

function load(): DemoStore {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as DemoStore;
      if (parsed && Array.isArray(parsed.slots)) return parsed;
    }
  } catch {
    /* corrupted store → reseed */
  }
  const fresh = seed();
  persist(fresh);
  return fresh;
}

function persist(store: DemoStore) {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(store));
  } catch {
    /* quota exceeded: keep working in memory for this session */
  }
}

/** Blob URLs do not survive reloads — store demo uploads as data URLs. */
async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve) => {
    const fr = new FileReader();
    fr.onload = () => resolve(String(fr.result));
    fr.readAsDataURL(blob);
  });
}

type Listener = () => void;
const listeners = new Map<string, Set<Listener>>();

function emit(date: string) {
  listeners.get(date)?.forEach((fn) => fn());
}

export const demoApi: DataApi = {
  mode: "demo",

  async getSettings() {
    return { ...load().settings };
  },

  async getAddons() {
    // Returns all rows; public UI filters is_active itself (matches RLS behaviour).
    return load().addons.sort((a, b) => a.sort_order - b.sort_order);
  },

  async getSlots(date: string) {
    const t0 = today();
    return load()
      .slots.filter((s) => s.date === date && s.is_active && date >= t0)
      .sort((a, b) => a.start_time.localeCompare(b.start_time));
  },

  async getBlockedDates(from: string, to: string) {
    return load().blocked.filter((b) => b.date >= from && b.date <= to);
  },

  subscribeSlots(date, onChange) {
    if (!listeners.has(date)) listeners.set(date, new Set());
    listeners.get(date)!.add(onChange);
    return () => {
      listeners.get(date)?.delete(onChange);
    };
  },

  async createBooking(input: BookingInput): Promise<BookingResult> {
    const store = load();
    const { slot, name, email, phone, addonIds, honeypot, formTs } = input;

    if (honeypot.trim() !== "") {
      return { ok: false, code: "SPAM", message: "Submission rejected." };
    }
    if (Date.now() - formTs < 3000) {
      return { ok: false, code: "SPAM", message: "Please take a moment to review your details." };
    }
    if (name.trim().length < 2) {
      return { ok: false, code: "VALIDATION", message: "Please enter your full name." };
    }
    if (!isValidEmail(email)) {
      return { ok: false, code: "VALIDATION", message: "Please enter a valid email address." };
    }
    if (!/^[6-9]\d{9}$/.test(phone)) {
      return { ok: false, code: "VALIDATION", message: "Please enter a valid 10-digit mobile number." };
    }

    const live = store.slots.find((s) => s.id === slot.id);
    if (!live || !live.is_active || live.is_booked || live.date < today()) {
      emit(slot.date);
      return {
        ok: false,
        code: "SLOT_TAKEN",
        message: "This slot was just booked, please pick another.",
      };
    }

    const chosen = store.addons.filter((a) => addonIds.includes(a.id) && a.is_active);
    const addonTotal = chosen.reduce((sum, a) => sum + Number(a.price), 0);
    const total = Number(live.base_price) + addonTotal;

    const booking: Booking = {
      id: crypto.randomUUID(),
      slot_id: live.id,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone,
      addon_total: addonTotal,
      total_amount: total,
      status: "pending",
      created_at: new Date().toISOString(),
      addons: chosen.map((a) => ({ name: a.name, price: Number(a.price) })),
    };
    store.bookings.unshift(booking);
    live.is_booked = true;
    persist(store);
    emit(live.date);

    return {
      ok: true,
      receipt: {
        id: booking.id,
        total,
        status: "pending",
        slot: { date: live.date, start: live.start_time, end: live.end_time, label: live.label },
        name: booking.name,
        email: booking.email,
        phone: booking.phone,
        addons: booking.addons ?? [],
      },
    };
  },

  async getFeaturedGallery() {
    const all = load().gallery;
    const featured = all.filter((g) => g.is_featured);
    const list = featured.length > 0 ? featured : all;
    return [...list].sort((a, b) => a.sort_order - b.sort_order).slice(0, 6);
  },

  async getAllGallery() {
    return [...load().gallery].sort((a, b) => a.sort_order - b.sort_order);
  },

  async getHeroUrl() {
    return load().siteImages.find((s) => s.key === "hero")?.image_url ?? null;
  },

  // ── admin auth (demo: any username + 6-char password unlocks local dashboard) ──
  async login(username, password) {
    if (!username.trim()) return { ok: false, error: "Username is required." };
    if (password.length < 6) return { ok: false, error: "Password must be at least 6 characters." };
    localStorage.setItem(SESSION_KEY, "1");
    return { ok: true };
  },
  async logout() {
    localStorage.removeItem(SESSION_KEY);
  },
  async getSession() {
    return { loggedIn: localStorage.getItem(SESSION_KEY) === "1" };
  },
  subscribeAuth(cb) {
    const fn = () => cb({ loggedIn: localStorage.getItem(SESSION_KEY) === "1" });
    window.addEventListener("storage", fn);
    return () => window.removeEventListener("storage", fn);
  },

  // ── slots ──
  async adminGetSlots() {
    const t0 = today();
    return load()
      .slots.filter((s) => s.date >= t0)
      .sort((a, b) => a.date.localeCompare(b.date) || a.start_time.localeCompare(b.start_time));
  },
  async getDailyTemplates() {
    const raw = load().settings.daily_slot_templates;
    if (!raw) return SEED_TEMPLATES;
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as SlotTemplate[];
    } catch {}
    return SEED_TEMPLATES;
  },
  async saveDailyScheduleAndPropagate(templates: SlotTemplate[], daysCount = 60) {
    const validation = validateTemplateOverlaps(templates);
    if (validation.hasOverlap) {
      return { count: 0, error: validation.message || "Overlapping slot timings detected." };
    }
    const store = load();
    store.settings.daily_slot_templates = JSON.stringify(templates);

    const startDate = today();
    const endDate = addDays(startDate, daysCount);

    const booked = store.slots.filter(
      (s) => s.date >= startDate && s.date <= endDate && s.is_booked
    );
    store.slots = store.slots.filter(
      (s) => s.date < startDate || s.date > endDate || s.is_booked
    );

    const blockedSet = new Set(store.blocked.map((b) => b.date));
    let count = 0;

    for (let d = startDate; d <= endDate; d = addDays(d, 1)) {
      if (blockedSet.has(d)) continue;
      const dayBooked = booked.filter((b) => b.date === d);

      for (const t of templates) {
        const conflicts = dayBooked.some((b) =>
          slotsOverlap(t.start_time, t.end_time, b.start_time, b.end_time)
        );
        if (!conflicts) {
          store.slots.push({
            id: crypto.randomUUID(),
            date: d,
            start_time: t.start_time,
            end_time: t.end_time,
            label: t.label || null,
            base_price: Number(t.base_price),
            is_active: true,
            is_booked: false,
          });
          count++;
        }
      }
    }

    persist(store);
    for (let d = startDate; d <= endDate; d = addDays(d, 1)) {
      emit(d);
    }
    return { count };
  },
  async saveSlot(slot) {
    const store = load();
    if (slot.id) {
      const i = store.slots.findIndex((s) => s.id === slot.id);
      if (i >= 0) store.slots[i] = { ...store.slots[i], ...slot } as Slot;
      persist(store);
      if (slot.date) emit(slot.date);
      return {};
    }
    const dup = store.slots.find((s) => s.date === slot.date && s.start_time === slot.start_time);
    if (dup) return { error: "A slot with this date and start time already exists." };
    const created: Slot = {
      id: crypto.randomUUID(),
      date: slot.date!,
      start_time: slot.start_time!,
      end_time: slot.end_time!,
      label: slot.label ?? null,
      base_price: Number(slot.base_price ?? 1499),
      is_active: slot.is_active ?? true,
      is_booked: false,
    };
    store.slots.push(created);
    persist(store);
    emit(created.date);
    return {};
  },
  async deleteSlot(id) {
    const store = load();
    const slot = store.slots.find((s) => s.id === id);
    if (!slot) return { error: "Slot not found." };
    if (store.bookings.some((b) => b.slot_id === id && b.status !== "cancelled")) {
      return { error: "This slot has a booking — cancel the booking first." };
    }
    store.slots = store.slots.filter((s) => s.id !== id);
    persist(store);
    emit(slot.date);
    return {};
  },
  async generateSlots(dates, templates) {
    const validation = validateTemplateOverlaps(templates);
    if (validation.hasOverlap) {
      return { count: 0, error: validation.message || "Overlapping slot timings detected." };
    }
    const store = load();
    let count = 0;
    for (const date of dates) {
      for (const t of templates) {
        const exists = store.slots.find((s) => s.date === date && s.start_time === t.start_time);
        if (exists) continue;
        store.slots.push({
          id: crypto.randomUUID(),
          date,
          start_time: t.start_time,
          end_time: t.end_time,
          label: t.label || null,
          base_price: Number(t.base_price),
          is_active: true,
          is_booked: false,
        });
        count++;
      }
    }
    persist(store);
    dates.forEach(emit);
    return { count };
  },
  async getBlockedDatesAll() {
    return [...load().blocked].sort((a, b) => a.date.localeCompare(b.date));
  },
  async saveBlockedDate(date, reason) {
    const store = load();
    store.blocked = store.blocked.filter((b) => b.date !== date);
    store.blocked.push({ date, reason: reason || null });
    persist(store);
    return {};
  },
  async removeBlockedDate(date) {
    const store = load();
    store.blocked = store.blocked.filter((b) => b.date !== date);
    persist(store);
    return {};
  },

  // ── add-ons ──
  async saveAddon(addon) {
    const store = load();
    if (addon.id) {
      const i = store.addons.findIndex((a) => a.id === addon.id);
      if (i >= 0) store.addons[i] = { ...store.addons[i], ...addon } as Addon;
    } else {
      const dup = store.addons.find((a) => a.name.toLowerCase() === addon.name.toLowerCase());
      if (dup) return { error: "An add-on with this name already exists." };
      store.addons.push({
        id: crypto.randomUUID(),
        name: addon.name,
        description: addon.description ?? null,
        image_url: addon.image_url ?? null,
        price: Number(addon.price),
        is_active: addon.is_active ?? true,
        sort_order: addon.sort_order ?? store.addons.length + 1,
      });
    }
    persist(store);
    return {};
  },
  async deleteAddon(id) {
    const store = load();
    store.addons = store.addons.filter((a) => a.id !== id);
    persist(store);
    return {};
  },

  // ── bookings ──
  async listBookings() {
    const store = load();
    return store.bookings.map((b) => ({
      ...b,
      slot: store.slots.find((s) => s.id === b.slot_id),
    }));
  },
  async updateBookingStatus(id, status: BookingStatus) {
    const store = load();
    const b = store.bookings.find((x) => x.id === id);
    if (!b) return { error: "Booking not found." };
    b.status = status;
    const slot = store.slots.find((s) => s.id === b.slot_id);
    if (slot) {
      slot.is_booked = status !== "cancelled";
      emit(slot.date);
    }
    persist(store);
    return {};
  },
  subscribeAllBookings(onNewBooking) {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORE_KEY && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          if (parsed?.bookings?.length > 0) {
            onNewBooking(parsed.bookings[parsed.bookings.length - 1]);
          }
        } catch {}
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  },

  // ── images ──
  async getGallery() {
    return [...load().gallery].sort((a, b) => a.sort_order - b.sort_order);
  },
  async uploadGallery(file, caption, featured) {
    const res = await compressImage(file);
    if ("error" in res) return { error: res.error };
    const store = load();
    store.gallery.push({
      id: crypto.randomUUID(),
      image_url: await blobToDataUrl(res.blob),
      caption: caption || null,
      sort_order: store.gallery.length,
      is_featured: featured,
      created_at: new Date().toISOString(),
    });
    persist(store);
    return {};
  },
  async updateGallery(id, patch) {
    const store = load();
    const g = store.gallery.find((x) => x.id === id);
    if (g) Object.assign(g, patch);
    persist(store);
    return {};
  },
  async deleteGallery(id) {
    const store = load();
    store.gallery = store.gallery.filter((g) => g.id !== id);
    persist(store);
    return {};
  },
  async getSiteImages() {
    return load().siteImages;
  },
  async uploadSiteImage(key, file) {
    const res = await compressImage(file);
    if ("error" in res) return { error: res.error };
    const store = load();
    const url = await blobToDataUrl(res.blob);
    const existing = store.siteImages.find((s) => s.key === key);
    if (existing) existing.image_url = url;
    else store.siteImages.push({ id: crypto.randomUUID(), key, image_url: url });
    persist(store);
    return {};
  },
  async deleteSiteImage(key) {
    const store = load();
    store.siteImages = store.siteImages.filter((s) => s.key !== key);
    persist(store);
    return {};
  },

  // ── settings ──
  async setSetting(key, value) {
    const store = load();
    store.settings[key] = value;
    persist(store);
    return {};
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

    if (onProgress) {
      onProgress(25);
      await new Promise((r) => setTimeout(r, 100));
      onProgress(60);
      await new Promise((r) => setTimeout(r, 100));
      onProgress(100);
    }

    const safeName = file.name.replace(/[^a-zA-Z0-9.-]/g, "_");
    const uniqueId = `${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    const path = `${uniqueId}-${safeName}`;
    const url = URL.createObjectURL(file);
    return { url, path };
  },

  async deleteStoredVideo() {
    return {};
  },
};
