import { useState } from "react";
import { Image as ImageIcon, CalendarClock, LogOut, Package, Settings, Ticket } from "lucide-react";
import { api, isDemo } from "../lib/data";
import ImagesTab from "./tabs/ImagesTab";
import SlotsTab from "./tabs/SlotsTab";
import AddonsTab from "./tabs/AddonsTab";
import BookingsTab from "./tabs/BookingsTab";
import SettingsTab from "./tabs/SettingsTab";

const TABS = [
  { key: "images", label: "Images", icon: ImageIcon, element: ImagesTab },
  { key: "slots", label: "Slots & timings", icon: CalendarClock, element: SlotsTab },
  { key: "addons", label: "Add-ons & pricing", icon: Package, element: AddonsTab },
  { key: "bookings", label: "Customers", icon: Ticket, element: BookingsTab },
  { key: "settings", label: "Site settings", icon: Settings, element: SettingsTab },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<TabKey>("images");
  const Active = TABS.find((t) => t.key === tab)!.element;

  return (
    <div className="min-h-screen bg-stone-100 text-stone-800">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-900 text-amber-400 text-sm">
              ✦
            </span>
            <span>
              <span className="block text-sm font-semibold leading-none">Dreamlight</span>
              <span className="block text-[10px] uppercase tracking-widest text-stone-400">
                Admin dashboard
              </span>
            </span>
          </div>
          <button
            onClick={() => {
              void api.logout().then(onLogout);
            }}
            className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-1.5 text-xs font-medium text-stone-600 transition hover:bg-stone-50"
          >
            <LogOut size={13} /> Log out
          </button>
        </div>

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
    </div>
  );
}
