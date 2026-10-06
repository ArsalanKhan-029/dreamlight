import { useCallback, useEffect, useState } from "react";
import { Eye, EyeOff, Loader2, Plus, Trash2 } from "lucide-react";
import { api } from "../../lib/data";
import type { Addon } from "../../lib/types";
import { inr } from "../../lib/format";
import { useToast } from "../../context/ToastContext";
import { useSettings } from "../../context/SettingsContext";

export default function AddonsTab() {
  const { push } = useToast();
  const { refresh: refreshSettings, showAddonPrices } = useSettings();
  const [togglingPrice, setTogglingPrice] = useState(false);
  const [addons, setAddons] = useState<Addon[] | null>(null);
  const [draft, setDraft] = useState<{ name: string; price: string; description: string }>({
    name: "",
    price: "",
    description: "",
  });
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    try {
      setAddons(await api.getAddons());
    } catch (e) {
      push(String(e), "error");
      setAddons([]);
    }
  }, [push]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function toggleCustomerAddonPrices() {
    setTogglingPrice(true);
    const nextVal = showAddonPrices ? "false" : "true";
    const res = await api.setSetting("show_addon_prices", nextVal);
    setTogglingPrice(false);
    if (res.error) return push(res.error, "error");
    await refreshSettings();
    push(
      nextVal === "true"
        ? "Add-on prices are now VISIBLE to customers."
        : "Add-on prices are now HIDDEN from customers.",
      "success"
    );
  }

  async function saveAddon(a: Addon, patch: Partial<Addon>, msg?: string) {
    const res = await api.saveAddon({ ...a, ...patch });
    if (res.error) return push(res.error, "error");
    if (msg) push(msg, "success");
    await reload();
  }

  return (
    <div className="space-y-6">
      {/* Customer Price Visibility Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ${
              showAddonPrices ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            {showAddonPrices ? <Eye size={20} /> : <EyeOff size={20} />}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-stone-800">Customer Add-on Price Visibility</h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  showAddonPrices
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : "bg-amber-100 text-amber-800 border border-amber-300"
                }`}
              >
                {showAddonPrices ? "Prices Visible" : "Prices Hidden"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              {showAddonPrices
                ? "Customers see individual add-on prices (e.g. ₹499) during step 3 of booking."
                : "Individual add-on prices are hidden from customers during booking."}
            </p>
          </div>
        </div>

        <button
          onClick={toggleCustomerAddonPrices}
          disabled={togglingPrice}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition ${
            showAddonPrices
              ? "border border-stone-300 bg-stone-100 text-stone-700 hover:bg-stone-200"
              : "bg-amber-600 text-white hover:bg-amber-700"
          }`}
        >
          {togglingPrice ? (
            <Loader2 size={13} className="animate-spin" />
          ) : showAddonPrices ? (
            <EyeOff size={14} />
          ) : (
            <Eye size={14} />
          )}
          <span>{showAddonPrices ? "Hide Add-on Prices" : "Show Add-on Prices"}</span>
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <section className="rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-stone-700">Add-ons &amp; pricing</h2>
        <p className="mb-4 mt-1 text-xs text-stone-400">
          These names and prices appear in step 3 of the booking flow. Changes save instantly.
        </p>

        {addons === null ? (
          <div className="flex items-center gap-2 py-8 text-sm text-stone-400">
            <Loader2 size={15} className="animate-spin" /> Loading add-ons…
          </div>
        ) : addons.length === 0 ? (
          <p className="rounded-lg bg-stone-50 p-6 text-center text-sm text-stone-400">
            No add-ons yet — add Decoration, Cake and Fog on the right.
          </p>
        ) : (
          <ul className="space-y-3">
            {addons.map((a) => (
              <li key={a.id} className="rounded-xl border border-stone-200 p-4">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    defaultValue={a.name}
                    onBlur={(e) => {
                      if (e.target.value.trim() && e.target.value !== a.name) {
                        void saveAddon(a, { name: e.target.value.trim() }, "Name updated.");
                      }
                    }}
                    className="min-w-[120px] flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm font-medium focus:border-amber-500 focus:outline-none"
                    aria-label="Add-on name"
                  />
                  <span className="flex items-center gap-1 text-sm text-stone-500">
                    ₹
                    <input
                      type="number"
                      min={0}
                      defaultValue={a.price}
                      onBlur={(e) => {
                        const v = Number(e.target.value);
                        if (v !== Number(a.price)) void saveAddon(a, { price: v }, "Price updated.");
                      }}
                      className="w-24 rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                      aria-label="Add-on price"
                    />
                  </span>
                  <button
                    onClick={() => void saveAddon(a, { is_active: !a.is_active })}
                    className={`rounded-full px-3 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                      a.is_active ? "bg-emerald-100 text-emerald-700" : "bg-stone-200 text-stone-500"
                    }`}
                  >
                    {a.is_active ? "Active" : "Hidden"}
                  </button>
                  <button
                    onClick={async () => {
                      if (!confirm(`Delete "${a.name}"?`)) return;
                      const r = await api.deleteAddon(a.id);
                      if (r.error) push(r.error, "error");
                      else {
                        push("Add-on deleted.", "success");
                        await reload();
                      }
                    }}
                    aria-label={`Delete ${a.name}`}
                    className="text-stone-300 hover:text-red-500"
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
                <textarea
                  defaultValue={a.description ?? ""}
                  onBlur={(e) => {
                    if (e.target.value !== (a.description ?? "")) {
                      void saveAddon(a, { description: e.target.value || null });
                    }
                  }}
                  rows={2}
                  placeholder="Short description shown to customers…"
                  className="mt-3 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none"
                  aria-label={`${a.name} description`}
                />
                <p className="mt-1 text-[11px] text-stone-400">
                  Currently charged {inr(Number(a.price))} per booking when selected.
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="h-fit rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-stone-700">Add a new add-on</h2>
        <div className="space-y-3">
          <label className="block text-xs text-stone-500">
            Name *
            <input
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              placeholder="e.g. Balloon arch"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="block text-xs text-stone-500">
            Price (₹) *
            <input
              type="number"
              min={0}
              value={draft.price}
              onChange={(e) => setDraft({ ...draft, price: e.target.value })}
              placeholder="499"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </label>
          <label className="block text-xs text-stone-500">
            Description (optional)
            <textarea
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              rows={3}
              placeholder="What does the guest get?"
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
            />
          </label>
          <button
            disabled={busy || !draft.name.trim() || draft.price === ""}
            onClick={async () => {
              setBusy(true);
              const res = await api.saveAddon({
                name: draft.name.trim(),
                price: Number(draft.price),
                description: draft.description.trim() || null,
                is_active: true,
              });
              setBusy(false);
              if (res.error) return push(res.error, "error");
              push("Add-on created.", "success");
              setDraft({ name: "", price: "", description: "" });
              await reload();
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-40"
          >
            {busy ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />} Add add-on
          </button>
        </div>
      </section>
      </div>
    </div>
  );
}
