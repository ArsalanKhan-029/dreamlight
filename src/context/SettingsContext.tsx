import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/data";
import type { Addon } from "../lib/types";

interface SettingsState {
  settings: Record<string, string>;
  addons: Addon[];
  loading: boolean;
  showSlotPrices: boolean;
  showAddonPrices: boolean;
  showPrices: boolean;
  refresh: () => Promise<void>;
}

const SettingsContext = createContext<SettingsState>({
  settings: {},
  addons: [],
  loading: true,
  showSlotPrices: true,
  showAddonPrices: true,
  showPrices: true,
  refresh: async () => {},
});

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [addons, setAddons] = useState<Addon[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const [s, a] = await Promise.all([api.getSettings(), api.getAddons()]);
      setSettings(s);
      setAddons(a.filter((x) => x.is_active)); // booking flow only shows active add-ons
    } catch (e) {
      console.error("Failed to load settings", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const showSlotPrices = settings.show_slot_prices !== "false" && settings.show_prices !== "false";
  const showAddonPrices = settings.show_addon_prices !== "false" && settings.show_prices !== "false";
  const showPrices = settings.show_prices !== "false";

  return (
    <SettingsContext.Provider
      value={{
        settings,
        addons,
        loading,
        showSlotPrices,
        showAddonPrices,
        showPrices,
        refresh,
      }}
    >
      {children}
    </SettingsContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useSettings() {
  return useContext(SettingsContext);
}

/** Convenience defaults so the UI never shows blank contact info. */
export function useContact() {
  const { settings } = useSettings();
  return {
    call: settings.call_number || "+919381451194",
    whatsapp: settings.whatsapp_number || "919381451194",
    instagram: settings.instagram_url || "https://www.instagram.com/dreamlightpravitetheater/",
    maps: settings.maps_url || "https://www.google.com/maps/search/?api=1&query=Kapila+Nagar+Hydershakote+Hyderabad",
    video: settings.video_url || "",
  };
}
