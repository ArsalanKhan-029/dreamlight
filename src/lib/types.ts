export type BookingStatus = "pending" | "confirmed" | "cancelled";

export interface Slot {
  id: string;
  date: string; // YYYY-MM-DD
  start_time: string; // HH:MM:SS
  end_time: string;
  label: string | null;
  base_price: number;
  is_active: boolean;
  is_booked: boolean;
}

export interface BlockedDate {
  date: string;
  reason: string | null;
}

export interface Addon {
  id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  price: number;
  is_active: boolean;
  sort_order: number;
}

export interface GalleryImage {
  id: string;
  image_url: string;
  caption: string | null;
  sort_order: number;
  is_featured: boolean;
  created_at: string;
}

export interface SiteImage {
  id: string;
  key: string;
  image_url: string;
}

export interface Booking {
  id: string;
  slot_id: string;
  name: string;
  email: string;
  phone: string;
  addon_total: number;
  total_amount: number;
  status: BookingStatus;
  created_at: string;
  slot?: Slot;
  addons?: { name: string; price: number }[];
}

export interface BookingInput {
  slot: Slot;
  name: string;
  email: string;
  phone: string; // normalized 10-digit
  addonIds: string[];
  honeypot: string;
  formTs: number; // Date.now() when the form mounted
}

export interface BookingReceipt {
  id: string;
  total: number;
  status: string;
  slot: { date: string; start: string; end: string; label: string | null };
  name: string;
  email: string;
  phone: string;
  addons: { name: string; price: number }[];
}

export type BookingResult =
  | { ok: true; receipt: BookingReceipt }
  | { ok: false; code: "SLOT_TAKEN" | "VALIDATION" | "NETWORK" | "SPAM"; message: string };

export interface SlotTemplate {
  start_time: string;
  end_time: string;
  label: string;
  base_price: number;
}

export interface AuthState {
  loggedIn: boolean;
}
