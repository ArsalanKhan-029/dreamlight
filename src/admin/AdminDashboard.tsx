import { useEffect, useState } from "react";
import {
  Bell,
  BellRing,
  CalendarClock,
  Download,
  Image as ImageIcon,
  LogOut,
  Package,
  Settings,
  Share,
  Smartphone,
  Sparkles,
  Ticket,
  Volume2,
  X,
} from "lucide-react";
import { api, isDemo } from "../lib/data";
import ImagesTab from "./tabs/ImagesTab";
import SlotsTab from "./tabs/SlotsTab";
import AddonsTab from "./tabs/AddonsTab";
import BookingsTab from "./tabs/BookingsTab";
import SettingsTab from "./tabs/SettingsTab";
import {
  playChime,
  requestNotificationPermission,
  sendAdminNotification,
} from "../lib/notifications";
import { useToast } from "../context/ToastContext";

const TABS = [
  { key: "images", label: "Images", icon: ImageIcon, element: ImagesTab },
  { key: "slots", label: "Slots & timings", icon: CalendarClock, element: SlotsTab },
  { key: "addons", label: "Add-ons & pricing", icon: Package, element: AddonsTab },
  { key: "bookings", label: "Customers", icon: Ticket, element: BookingsTab },
  { key: "settings", label: "Site settings", icon: Settings, element: SettingsTab },
] as const;

type TabKey = (typeof TABS)[number]["key"];

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const { push } = useToast();
  const [tab, setTab] = useState<TabKey>("images");
  const Active = TABS.find((t) => t.key === tab)!.element;

  // App Install state
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

  // Push notification state
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  useEffect(() => {
    // Check standalone mode
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    // Check existing notification permission
    if ("Notification" in window && Notification.permission === "granted") {
      setNotificationsEnabled(true);
    }

    const handlePrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handlePrompt);

    // Subscribe to realtime bookings for instant push notifications
    const unsubBookings = api.subscribeAllBookings((booking) => {
      const slotTime = booking.slot
        ? `${booking.slot.start_time.slice(0, 5)}–${booking.slot.end_time.slice(0, 5)}`
        : "Slot";
      const title = "🎬 New Booking Received!";
      const body = `${booking.name} just booked ${slotTime} (+91 ${booking.phone})`;

      void sendAdminNotification(title, {
        body,
        icon: "/pwa-192x192.png",
        tag: `booking-${booking.id}`,
      });

      push(`🎬 New Booking: ${booking.name} (${slotTime})`, "info");
    });

    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      unsubBookings();
    };
  }, [push]);

  async function handleDownloadAdminApp() {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setDeferredPrompt(null);
        push("Dreamlight Admin App installed!", "success");
      }
      return;
    }
    // If no direct prompt, show instruction modal
    setShowInstallModal(true);
  }

  async function handleToggleNotifications() {
    if (!("Notification" in window)) {
      push("Web Notifications are not supported by this browser.", "error");
      return;
    }

    if (Notification.permission === "denied") {
      push("Notifications are blocked in your browser settings. Please allow notifications for this site in site settings.", "error");
      return;
    }

    const perm = await requestNotificationPermission();
    if (perm === "granted") {
      setNotificationsEnabled(true);
      playChime();
      void sendAdminNotification("🔔 Push Notifications Active!", {
        body: "You will now receive instant alerts for every new customer booking.",
        icon: "/pwa-192x192.png",
      });
      push("Push notifications activated!", "success");
    } else {
      setNotificationsEnabled(false);
      push("Notification permission was not granted.", "info");
    }
  }

  function handleTestNotification() {
    playChime();
    void sendAdminNotification("🎬 Test Alert: Dreamlight Admin", {
      body: "Instant notification system is working perfectly! All new bookings will alert you.",
      icon: "/pwa-192x192.png",
    });
    push("Test push notification and sound alert sent!", "success");
  }

  return (
    <div className="min-h-screen bg-stone-100 text-stone-800">
      <header className="border-b border-stone-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Logo & Brand */}
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-amber-400 text-sm">
              ✦
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="block text-sm font-semibold leading-none">Dreamlight Admin</span>
                {isStandalone && (
                  <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-emerald-800">
                    App Mode
                  </span>
                )}
              </div>
              <span className="block text-[10px] uppercase tracking-widest text-stone-400">
                Theatre operations
              </span>
            </div>
          </div>

          {/* Actions toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Download Admin App button */}
            <button
              onClick={handleDownloadAdminApp}
              className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 transition hover:bg-amber-100"
              title="Download/Install Dreamlight Admin App to your Home Screen"
            >
              <Download size={13} className="text-amber-700" />
              <span>Download Admin App</span>
            </button>

            {/* Push Notifications Toggle */}
            <button
              onClick={handleToggleNotifications}
              className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                notificationsEnabled
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"
                  : "border-stone-300 bg-white text-stone-700 hover:bg-stone-50"
              }`}
              title={
                notificationsEnabled
                  ? "Push notifications are active for all new bookings"
                  : "Click to enable instant booking push notifications"
              }
            >
              {notificationsEnabled ? (
                <>
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
                  </span>
                  <BellRing size={13} className="text-emerald-700" />
                  <span>Alerts ON</span>
                </>
              ) : (
                <>
                  <Bell size={13} className="text-stone-500" />
                  <span>Enable Push Alerts</span>
                </>
              )}
            </button>

            {/* Test Notification Button */}
            {notificationsEnabled && (
              <button
                onClick={handleTestNotification}
                className="flex items-center gap-1 rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-[11px] font-medium text-stone-600 transition hover:bg-stone-100"
                title="Send a test notification & sound chime"
              >
                <Volume2 size={12} /> Test Alert
              </button>
            )}

            {/* Log out */}
            <button
              onClick={() => {
                void api.logout().then(onLogout);
              }}
              className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:bg-stone-50"
            >
              <LogOut size={13} /> Log out
            </button>
          </div>
        </div>

        {/* Tab navigation */}
        <nav className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-4 pb-2" aria-label="Admin tabs">
          {TABS.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              aria-current={tab === t.key ? "page" : undefined}
              className={`flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium transition ${
                tab === t.key
                  ? "bg-stone-900 text-white"
                  : "text-stone-500 hover:bg-stone-200/60 hover:text-stone-800"
              }`}
            >
              <t.icon size={14} /> {t.label}
            </button>
          ))}
        </nav>
      </header>

      {isDemo && (
        <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800">
          Demo mode — Supabase not connected. Changes are saved in this browser only.
        </div>
      )}

      <main className="mx-auto max-w-6xl px-4 py-6">
        <Active />
      </main>

      {/* Download Admin App Guide Modal */}
      {showInstallModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-amber-100 text-amber-800">
                  <Smartphone size={22} />
                </div>
                <div>
                  <h3 className="text-base font-bold text-stone-800">Download Dreamlight Admin App</h3>
                  <p className="text-xs text-stone-500">Install directly to your device home screen</p>
                </div>
              </div>
              <button
                onClick={() => setShowInstallModal(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-600"
              >
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-xs text-stone-700">
              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <p className="font-semibold text-stone-900 mb-1">📱 Android (Chrome / Samsung / Edge):</p>
                <p>Tap the <strong>⋮ (Menu)</strong> at the top right of your browser, then select <strong>&quot;Install App&quot;</strong> or <strong>&quot;Add to Home screen&quot;</strong>.</p>
              </div>

              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <p className="font-semibold text-stone-900 mb-1 flex items-center gap-1">
                  🍏 iPhone / iPad (Safari):
                </p>
                <p>Tap the <strong>Share</strong> button <Share size={12} className="inline text-amber-700" /> at the bottom, scroll down and tap <strong>&quot;Add to Home Screen&quot;</strong>.</p>
              </div>

              <div className="rounded-xl border border-stone-200 bg-stone-50 p-3">
                <p className="font-semibold text-stone-900 mb-1">💻 Laptop / PC (Chrome / Edge):</p>
                <p>Click the <strong>Install</strong> icon in the address bar (or Menu $\rightarrow$ &quot;Install Dreamlight Admin&quot;).</p>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2 rounded-xl bg-amber-50 p-3 text-[11px] text-amber-800">
              <Sparkles size={14} className="shrink-0 text-amber-600" />
              <span>Once installed, it opens directly into the Admin Dashboard without needing browser tabs!</span>
            </div>

            <button
              onClick={() => setShowInstallModal(false)}
              className="mt-5 w-full rounded-xl bg-stone-900 py-2.5 text-xs font-semibold text-white transition hover:bg-stone-800"
            >
              Got it!
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
