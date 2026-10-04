import { useCallback, useEffect, useState } from "react";
import { Ban, CalendarPlus, Loader2, Plus, Trash2, X } from "lucide-react";
import { api } from "../../lib/data";
import type { BlockedDate, Slot, SlotTemplate } from "../../lib/types";
import { addDays, fmtDate, fmtTime, inr, today } from "../../lib/format";
import { useToast } from "../../context/ToastContext";

const DEFAULT_TEMPLATES: SlotTemplate[] = [
  { start_time: "10:00:00", end_time: "13:00:00", label: "Morning matinee", base_price: 1499 },
  { start_time: "14:00:00", end_time: "17:00:00", label: "Afternoon", base_price: 1499 },
  { start_time: "18:00:00", end_time: "21:00:00", label: "Evening (peak)", base_price: 1999 },
  { start_time: "22:00:00", end_time: "01:00:00", label: "Late night", base_price: 1299 },
];

export default function SlotsTab() {
  const { push } = useToast();
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [blocked, setBlocked] = useState<BlockedDate[]>([]);
  const [templates, setTemplates] = useState<SlotTemplate[]>(DEFAULT_TEMPLATES);
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(addDays(today(), 6));
  const [busy, setBusy] = useState(false);

  // Block-a-date form
  const [blockDate, setBlockDate] = useState(today());
  const [blockReason, setBlockReason] = useState("");

  const reload = useCallback(async () => {
    try {
      const [s, b] = await Promise.all([api.adminGetSlots(), api.getBlockedDatesAll()]);
      setSlots(s);
      setBlocked(b);
    } catch (e) {
      push(String(e), "error");
      setSlots([]);
    }
  }, [push]);

  useEffect(() => {
    void reload();
  }, [reload]);

  async function generate() {
    if (!from || !to || from > to) return push("Pick a valid date range.", "error");
    const dates: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
    if (dates.length > 90) return push("Range too large — max 90 days.", "error");
    setBusy(true);
    const res = await api.generateSlots(dates, templates.filter((t) => t.start_time));
    setBusy(false);
    if (res.error) return push(res.error, "error");
    push(
      res.count ? `Generated ${res.count} slots.` : "All slots already exist for that range.",
      res.count ? "success" : "info"
    );
    await reload();
  }

  async function patchSlot(s: Slot, patch: Partial<Slot>, msg?: string) {
    const res = await api.saveSlot({ ...s, ...patch });
    if (res.error) return push(res.error, "error");
    if (msg) push(msg, "success");
    await reload();
  }

  async function removeSlot(id: string) {
    if (!confirm("Delete this slot?")) return;
    const res = await api.deleteSlot(id);
    if (res.error) return push(res.error, "error");
    push("Slot deleted.", "success");
    await reload();
  }

  const grouped: [string, Slot[]][] = [];
  if (slots) {
    for (const s of slots) {
      const last = grouped[grouped.length - 1];
      if (last && last[0] === s.date) last[1].push(s);
      else grouped.push([s.date, [s]]);
    }
  }

  const inputCls =
    "rounded-lg border border-stone-300 px-2 py-1.5 text-xs focus:border-amber-500 focus:outline-none";

  return (
    <div className="grid gap-8 lg:grid-cols-[340px_1fr]">
      {/* Left: generator + blocked dates */}
      <div className="space-y-6">
        <section className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-stone-700">
            <CalendarPlus size={15} /> Generate slots
          </h2>
          <p className="mb-3 mt-1 text-xs text-stone-400">
            Creates any missing slots in the date range from your daily template.
          </p>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-stone-500">
              From
              <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className={`mt-1 w-full ${inputCls}`} />
            </label>
            <label className="text-xs text-stone-500">
              To
              <input type="date" value={to} onChange={(e) => setTo(e.target.value)} className={`mt-1 w-full ${inputCls}`} />
            </label>
          </div>

          <div className="mt-3 space-y-2">
            {templates.map((t, i) => (
              <div key={i} className="grid grid-cols-[1fr_1fr_auto] gap-1">
                <input
                  type="time"
                  value={t.start_time.slice(0, 5)}
                  onChange={(e) => {
                    const next = [...templates];
                    const start = e.target.value + ":00";
                    const h = parseInt(e.target.value.slice(0, 2), 10);
                    const endH = String((h + 3) % 24).padStart(2, "0");
                    next[i] = { ...t, start_time: start, end_time: `${endH}${e.target.value.slice(2)}:00` };
                    setTemplates(next);
                  }}
                  className={inputCls}
                  title="Start time (3-hour slots)"
                />
                <input
                  type="number"
                  min={0}
                  value={t.base_price}
                  onChange={(e) => {
                    const next = [...templates];
                    next[i] = { ...t, base_price: Number(e.target.value) };
                    setTemplates(next);
                  }}
                  className={inputCls}
                  title="Price ₹"
                />
                <button
                  onClick={() => setTemplates(templates.filter((_, j) => j !== i))}
                  aria-label="Remove template row"
                  className="rounded-lg border border-stone-300 p-1.5 text-stone-400 hover:bg-stone-50"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
          <div className="mt-3 flex items-center justify-between">
            <button
              onClick={() =>
                setTemplates([
                  ...templates,
                  { start_time: "00:00:00", end_time: "03:00:00", label: "New slot", base_price: 1499 },
                ])
              }
              className="flex items-center gap-1 text-xs font-medium text-amber-700 hover:underline"
            >
              <Plus size={12} /> Add time
            </button>
            <button
              onClick={generate}
              disabled={busy}
              className="flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-50"
            >
              {busy ? <Loader2 size={13} className="animate-spin" /> : <CalendarPlus size={13} />}
              Generate
            </button>
          </div>
        </section>

        <section className="rounded-xl border border-stone-200 bg-white p-4">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-stone-700">
            <Ban size={15} /> Block a date
          </h2>
          <p className="mb-3 mt-1 text-xs text-stone-400">Blocked dates cannot be booked.</p>
          <div className="flex flex-wrap gap-2">
            <input type="date" value={blockDate} onChange={(e) => setBlockDate(e.target.value)} className={inputCls} />
            <input
              value={blockReason}
              onChange={(e) => setBlockReason(e.target.value)}
              placeholder="Reason (optional)"
              className={`flex-1 ${inputCls}`}
            />
            <button
              onClick={async () => {
                const r = await api.saveBlockedDate(blockDate, blockReason);
                if (r.error) push(r.error, "error");
                else {
                  push("Date blocked.", "success");
                  setBlockReason("");
                  await reload();
                }
              }}
              className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
            >
              Block
            </button>
          </div>
          {blocked.length > 0 && (
            <ul className="mt-3 space-y-1">
              {blocked.map((b) => (
                <li key={b.date} className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-xs">
                  <span>
                    {fmtDate(b.date)} {b.reason && <span className="text-stone-400">— {b.reason}</span>}
                  </span>
                  <button
                    onClick={async () => {
                      await api.removeBlockedDate(b.date);
                      await reload();
                    }}
                    aria-label={`Unblock ${b.date}`}
                    className="text-stone-400 hover:text-emerald-600"
                  >
                    <X size={13} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Right: slot list */}
      <section className="rounded-xl border border-stone-200 bg-white p-4">
        <h2 className="text-sm font-semibold text-stone-700">Upcoming slots</h2>
        <p className="mb-3 mt-1 text-xs text-stone-400">
          Edit price inline, toggle availability, or delete. Booked slots show a badge.
        </p>

        {slots === null ? (
          <div className="flex items-center gap-2 py-8 text-sm text-stone-400">
            <Loader2 size={15} className="animate-spin" /> Loading slots…
          </div>
        ) : grouped.length === 0 ? (
          <p className="rounded-lg bg-stone-50 p-6 text-center text-sm text-stone-400">
            No upcoming slots — generate some on the left.
          </p>
        ) : (
          <div className="max-h-[70vh] space-y-5 overflow-y-auto pr-1">
            {grouped.map(([date, list]) => (
              <div key={date}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
                  {fmtDate(date)}
                </h3>
                <ul className="space-y-2">
                  {list.map((s) => (
                    <li
                      key={s.id}
                      className="flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 px-3 py-2 text-xs"
                    >
                      <span className="font-medium text-stone-700">
                        {fmtTime(s.start_time)} – {fmtTime(s.end_time)}
                      </span>
                      <span className="text-stone-400">{s.label}</span>
                      <span className="flex items-center gap-1">
                        ₹
                        <input
                          type="number"
                          min={0}
                          defaultValue={s.base_price}
                          onBlur={(e) => {
                            const v = Number(e.target.value);
                            if (v !== Number(s.base_price)) void patchSlot(s, { base_price: v }, "Price updated.");
                          }}
                          className={`${inputCls} w-20`}
                          aria-label="Slot price"
                        />
                      </span>
                      <button
                        onClick={() => void patchSlot(s, { is_active: !s.is_active })}
                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${
                          s.is_active
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-stone-200 text-stone-500"
                        }`}
                      >
                        {s.is_active ? "Active" : "Disabled"}
                      </button>
                      {s.is_booked && (
                        <span className="rounded-full bg-blue-100 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-blue-700">
                          Booked
                        </span>
                      )}
                      <span className="ml-auto font-medium text-stone-600">
                        {inr(Number(s.base_price))}
                      </span>
                      <button
                        onClick={() => void removeSlot(s.id)}
                        aria-label="Delete slot"
                        className="text-stone-300 hover:text-red-500"
                      >
                        <Trash2 size={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
