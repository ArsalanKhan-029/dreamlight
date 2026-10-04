import { useEffect, useState } from "react";
import { Loader2, Save } from "lucide-react";
import { api } from "../../lib/data";
import { useToast } from "../../context/ToastContext";

const FIELDS: { key: string; label: string; hint: string; type?: string }[] = [
  {
    key: "video_url",
    label: "Floating video URL",
    hint: "YouTube link or direct .mp4 URL. Empty = window hidden. It plays muted with an unmute control.",
  },
  {
    key: "call_number",
    label: "Call-to-book number",
    hint: "Used by the “Call to Book” button. Format: +919381451194",
    type: "tel",
  },
  {
    key: "whatsapp_number",
    label: "WhatsApp number",
    hint: "Used by the floating WhatsApp button and booking confirmations. e.g. 919381451194",
  },
  {
    key: "instagram_url",
    label: "Instagram URL",
    hint: "Full profile link, e.g. https://www.instagram.com/yourhandle",
    type: "url",
  },
  {
    key: "maps_url",
    label: "Google Maps link",
    hint: "Share link for the Location floating button.",
    type: "url",
  },
];

export default function SettingsTab() {
  const { push } = useToast();
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api
      .getSettings()
      .then(setValues)
      .catch((e) => {
        push(String(e), "error");
        setValues({});
      });
  }, [push]);

  async function saveAll() {
    if (!values) return;
    setSaving(true);
    for (const f of FIELDS) {
      const res = await api.setSetting(f.key, values[f.key] ?? "");
      if (res.error) {
        setSaving(false);
        return push(`${f.label}: ${res.error}`, "error");
      }
    }
    setSaving(false);
    push("Settings saved.", "success");
  }

  if (!values) {
    return (
      <div className="flex items-center gap-2 py-10 text-sm text-stone-400">
        <Loader2 size={15} className="animate-spin" /> Loading settings…
      </div>
    );
  }

  return (
    <section className="max-w-2xl rounded-xl border border-stone-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-stone-700">Site settings</h2>
      <p className="mb-5 mt-1 text-xs text-stone-400">
        These values drive the public site instantly — floating video, contact buttons and links.
      </p>

      <div className="space-y-4">
        {FIELDS.map((f) => (
          <label key={f.key} className="block">
            <span className="mb-1 block text-xs font-medium text-stone-600">{f.label}</span>
            <input
              type={f.type ?? "text"}
              value={values[f.key] ?? ""}
              onChange={(e) => setValues({ ...values, [f.key]: e.target.value })}
              placeholder={f.key === "video_url" ? "https://youtube.com/watch?v=… or https://…/video.mp4" : ""}
              className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-sm focus:border-amber-500 focus:outline-none"
            />
            <span className="mt-1 block text-[11px] text-stone-400">{f.hint}</span>
          </label>
        ))}
      </div>

      <button
        onClick={saveAll}
        disabled={saving}
        className="mt-6 flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-stone-700 disabled:opacity-50"
      >
        {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
        Save all settings
      </button>
    </section>
  );
}
