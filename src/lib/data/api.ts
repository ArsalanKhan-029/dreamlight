import type {
  Addon,
  AuthState,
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

/**
 * Single data interface with two implementations:
 *  - supabaseApi: real backend (Postgres, RLS, Realtime, Storage, Auth)
 *  - demoApi: localStorage-backed demo mode used when no Supabase keys are set,
 *            so the UI is fully explorable before the backend is connected.
 */
export interface DataApi {
  mode: "supabase" | "demo";

  // ── public ──
  getSettings(): Promise<Record<string, string>>;
  getAddons(): Promise<Addon[]>;
  getSlots(date: string): Promise<Slot[]>;
  getBlockedDates(from: string, to: string): Promise<BlockedDate[]>;
  /** Realtime: fires whenever slots for the given date change. Returns unsubscribe. */
  subscribeSlots(date: string, onChange: () => void): () => void;
  createBooking(input: BookingInput): Promise<BookingResult>;
  getFeaturedGallery(): Promise<GalleryImage[]>;
  getAllGallery(): Promise<GalleryImage[]>;
  getHeroUrl(): Promise<string | null>;

  // ── admin auth ──
  login(username: string, password: string): Promise<{ ok: boolean; error?: string }>;
  logout(): Promise<void>;
  getSession(): Promise<AuthState>;
  subscribeAuth(cb: (s: AuthState) => void): () => void;

  // ── admin: slots ──
  adminGetSlots(): Promise<Slot[]>;
  getDailyTemplates(): Promise<SlotTemplate[]>;
  saveDailyScheduleAndPropagate(templates: SlotTemplate[], daysCount?: number): Promise<{ count: number; error?: string }>;
  saveSlot(slot: Partial<Slot> & { id?: string }): Promise<{ error?: string }>;
  deleteSlot(id: string): Promise<{ error?: string }>;
  generateSlots(dates: string[], templates: SlotTemplate[]): Promise<{ count: number; error?: string }>;
  getBlockedDatesAll(): Promise<BlockedDate[]>;
  saveBlockedDate(date: string, reason: string): Promise<{ error?: string }>;
  removeBlockedDate(date: string): Promise<{ error?: string }>;

  // ── admin: add-ons ──
  saveAddon(addon: Partial<Addon> & { name: string; price: number }): Promise<{ error?: string }>;
  deleteAddon(id: string): Promise<{ error?: string }>;

  // ── admin: bookings ──
  listBookings(): Promise<Booking[]>;
  updateBookingStatus(id: string, status: BookingStatus): Promise<{ error?: string }>;
  subscribeAllBookings(onNewBooking: (booking: Booking) => void): () => void;

  // ── admin: images ──
  getGallery(): Promise<GalleryImage[]>;
  uploadGallery(file: File, caption: string, featured: boolean): Promise<{ error?: string }>;
  updateGallery(
    id: string,
    patch: Partial<Pick<GalleryImage, "caption" | "is_featured" | "sort_order">>
  ): Promise<{ error?: string }>;
  deleteGallery(id: string): Promise<{ error?: string }>;
  getSiteImages(): Promise<SiteImage[]>;
  uploadSiteImage(key: string, file: File): Promise<{ error?: string }>;
  deleteSiteImage(key: string): Promise<{ error?: string }>;

  // ── admin: settings & video ──
  setSetting(key: string, value: string): Promise<{ error?: string }>;
  uploadVideo(
    file: File,
    onProgress?: (percent: number) => void
  ): Promise<{ url?: string; path?: string; error?: string }>;
  deleteStoredVideo(path: string): Promise<{ error?: string }>;
}
