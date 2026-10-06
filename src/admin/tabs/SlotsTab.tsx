import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Ban,
  Calendar,
  CalendarPlus,
  Clock,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Save,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { api } from "../../lib/data";
import type { BlockedDate, Slot, SlotTemplate } from "../../lib/types";
import {
  addDays,
  fmtDate,
  fmtTime,
  formatDuration,
  slotsOverlap,
  today,
  validateTemplateOverlaps,
} from "../../lib/format";
import { useToast } from "../../context/ToastContext";
import { useSettings } from "../../context/SettingsContext";

const DEFAULT_TEMPLATES: SlotTemplate[] = [
  { start_time: "10:00:00", end_time: "13:00:00", label: "Morning matinee", base_price: 1499 },
  { start_time: "14:00:00", end_time: "17:00:00", label: "Afternoon", base_price: 1499 },
  { start_time: "18:00:00", end_time: "21:00:00", label: "Evening (peak)", base_price: 1999 },
  { start_time: "22:00:00", end_time: "01:00:00", label: "Late night", base_price: 1299 },
];

export default function SlotsTab() {
  const { push } = useToast();
  const { refresh: refreshSettings, showSlotPrices } = useSettings();
  const [togglingPrice, setTogglingPrice] = useState(false);
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [blocked, setBlocked] = useState<BlockedDate[]>([]);
  const [templates, setTemplates] = useState<SlotTemplate[]>(DEFAULT_TEMPLATES);
  const [savingDaily, setSavingDaily] = useState(false);

  // Custom date range generation state
  const [showCustomRange, setShowCustomRange] = useState(false);
  const [from, setFrom] = useState(today());
  const [to, setTo] = useState(addDays(today(), 6));
  const [busyRange, setBusyRange] = useState(false);

  // Single custom slot creation form
  const [showAddSingle, setShowAddSingle] = useState(false);
  const [singleDate, setSingleDate] = useState(today());
  const [singleStart, setSingleStart] = useState("10:00");
  const [singleEnd, setSingleEnd] = useState("13:00");
  const [singleLabel, setSingleLabel] = useState("Special Slot");
  const [singlePrice, setSinglePrice] = useState(1499);
  const [addingSingle, setAddingSingle] = useState(false);

  // Editing existing slot modal/state
  const [editingSlot, setEditingSlot] = useState<Slot | null>(null);
  const [editStart, setEditStart] = useState("");
  const [editEnd, setEditEnd] = useState("");
  const [editLabel, setEditLabel] = useState("");
  const [editPrice, setEditPrice] = useState(0);
  const [editIsBooked, setEditIsBooked] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Block-a-date form
  const [blockDate, setBlockDate] = useState(today());
  const [blockReason, setBlockReason] = useState("");

  // Live validation for template slots
  const templateValidation = validateTemplateOverlaps(templates);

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
    void api.getDailyTemplates().then((tpls) => {
      if (tpls && tpls.length > 0) {
        setTemplates(tpls);
      }
    });
  }, [reload]);

  /**
   * Saves the daily slot timing template permanently and automatically updates/propagates
   * the timings to all upcoming days (today forward), while preserving already-booked slots.
   */
  async function saveDailySchedule() {
    if (templateValidation.hasOverlap) {
      return push(
        templateValidation.message || "Please resolve overlapping slot timings before saving.",
        "error"
      );
    }
    const validTemplates = templates.filter((t) => t.start_time && t.end_time);
    if (validTemplates.length === 0) {
      return push("Add at least one slot timing template.", "error");
    }

    setSavingDaily(true);
    const res = await api.saveDailyScheduleAndPropagate(validTemplates, 60);
    setSavingDaily(false);

    if (res.error) return push(res.error, "error");
    push(
      `Daily schedule saved! Updated future slots for upcoming days (${res.count} slots ready).`,
      "success"
    );
    await reload();
  }

  async function generateCustomRange() {
    if (!from || !to || from > to) return push("Pick a valid date range.", "error");
    const dates: string[] = [];
    for (let d = from; d <= to; d = addDays(d, 1)) dates.push(d);
    if (dates.length > 90) return push("Range too large — max 90 days.", "error");

    if (templateValidation.hasOverlap) {
      return push(
        templateValidation.message || "Please resolve overlapping slot timings before generating.",
        "error"
      );
    }

    const validTemplates = templates.filter((t) => t.start_time && t.end_time);
    if (validTemplates.length === 0) return push("Add at least one valid slot timing template.", "error");

    setBusyRange(true);
    const res = await api.generateSlots(dates, validTemplates);
    setBusyRange(false);
    if (res.error) return push(res.error, "error");
    push(
      res.count ? `Generated ${res.count} slots.` : "All slots already exist for that range.",
      res.count ? "success" : "info"
    );
    await reload();
  }

  async function createSingleSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!singleDate || !singleStart || !singleEnd) {
      return push("Please provide a date, start time, and end time.", "error");
    }

    const sStart = singleStart.length === 5 ? `${singleStart}:00` : singleStart;
    const sEnd = singleEnd.length === 5 ? `${singleEnd}:00` : singleEnd;

    if (sStart.slice(0, 5) === sEnd.slice(0, 5)) {
      return push("Start time and End time cannot be the same.", "error");
    }

    // Check overlap against existing slots on the same date
    const existingOnDate = (slots ?? []).filter((s) => s.date === singleDate);
    const conflict = existingOnDate.find((s) => slotsOverlap(sStart, sEnd, s.start_time, s.end_time));
    if (conflict) {
      return push(
        `Overlap error: This slot (${fmtTime(sStart)} – ${fmtTime(sEnd)}) overlaps with existing slot "${conflict.label || "Slot"}" (${fmtTime(conflict.start_time)} – ${fmtTime(conflict.end_time)}) on ${fmtDate(singleDate)}.`,
        "error"
      );
    }

    setAddingSingle(true);
    const res = await api.saveSlot({
      date: singleDate,
      start_time: sStart,
      end_time: sEnd,
      label: singleLabel.trim() || null,
      base_price: Number(singlePrice),
      is_active: true,
      is_booked: false,
    });
    setAddingSingle(false);

    if (res.error) return push(res.error, "error");
    push("Slot created successfully.", "success");
    setShowAddSingle(false);
    await reload();
  }

  function openEditSlot(s: Slot) {
    setEditingSlot(s);
    setEditStart(s.start_time.slice(0, 5));
    setEditEnd(s.end_time.slice(0, 5));
    setEditLabel(s.label || "");
    setEditPrice(Number(s.base_price));
    setEditIsBooked(Boolean(s.is_booked));
  }

  async function saveEditedSlot(e: React.FormEvent) {
    e.preventDefault();
    if (!editingSlot) return;

    const eStart = editStart.length === 5 ? `${editStart}:00` : editStart;
    const eEnd = editEnd.length === 5 ? `${editEnd}:00` : editEnd;

    if (eStart.slice(0, 5) === eEnd.slice(0, 5)) {
      return push("Start time and End time cannot be the same.", "error");
    }

    // Check overlap against other existing slots on the same date
    const otherOnDate = (slots ?? []).filter(
      (s) => s.date === editingSlot.date && s.id !== editingSlot.id
    );
    const conflict = otherOnDate.find((s) => slotsOverlap(eStart, eEnd, s.start_time, s.end_time));
    if (conflict) {
      return push(
        `Overlap error: Edited timings (${fmtTime(eStart)} – ${fmtTime(eEnd)}) overlap with existing slot "${conflict.label || "Slot"}" (${fmtTime(conflict.start_time)} – ${fmtTime(conflict.end_time)}) on ${fmtDate(editingSlot.date)}.`,
        "error"
      );
    }

    setSavingEdit(true);
    const res = await api.saveSlot({
      ...editingSlot,
      start_time: eStart,
      end_time: eEnd,
      label: editLabel.trim() || null,
      base_price: Number(editPrice),
      is_booked: editIsBooked,
    });
    setSavingEdit(false);

    if (res.error) return push(res.error, "error");
    push("Slot updated successfully.", "success");
    setEditingSlot(null);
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

  async function toggleCustomerSlotPrices() {
    setTogglingPrice(true);
    const nextVal = showSlotPrices ? "false" : "true";
    const res = await api.setSetting("show_slot_prices", nextVal);
    setTogglingPrice(false);
    if (res.error) return push(res.error, "error");
    await refreshSettings();
    push(
      nextVal === "true"
        ? "Slot prices are now VISIBLE to customers."
        : "Slot prices are now HIDDEN from customers (customers will see 'Call for Special Price').",
      "success"
    );
  }

  const inputCls =
    "rounded-lg border border-stone-300 px-2.5 py-1.5 text-xs focus:border-amber-500 focus:outline-none";

  return (
    <div className="space-y-6">
      {/* Price Visibility Controller Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg ${
              showSlotPrices ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700"
            }`}
          >
            {showSlotPrices ? <Eye size={20} /> : <EyeOff size={20} />}
          </span>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-semibold text-stone-800">Customer Slot Price Visibility</h3>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  showSlotPrices
                    ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                    : "bg-amber-100 text-amber-800 border border-amber-300"
                }`}
              >
                {showSlotPrices ? "Prices Visible" : "Prices Hidden (Call for Special Offer)"}
              </span>
            </div>
            <p className="mt-0.5 text-xs text-stone-500">
              {showSlotPrices
                ? "Customers can see exact slot pricing when choosing their slots."
                : "Slot prices & totals are hidden. Customers are prompted to call or WhatsApp for special customized pricing."}
            </p>
          </div>
        </div>

        <button
          onClick={toggleCustomerSlotPrices}
          disabled={togglingPrice}
          className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold shadow-xs transition ${
            showSlotPrices
              ? "border border-stone-300 bg-stone-100 text-stone-700 hover:bg-stone-200"
              : "bg-amber-600 text-white hover:bg-amber-700"
          }`}
        >
          {togglingPrice ? (
            <Loader2 size={13} className="animate-spin" />
          ) : showSlotPrices ? (
            <EyeOff size={14} />
          ) : (
            <Eye size={14} />
          )}
          <span>{showSlotPrices ? "Hide Prices from Customers" : "Show Prices to Customers"}</span>
        </button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[400px_1fr]">
      {/* Left Column: Daily Slot Schedule Manager, Custom Single Slot, Blocked Dates */}
      <div className="space-y-6">
        {/* Daily Schedule Template Card */}
        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-stone-800">
              <Sparkles size={16} className="text-amber-600" /> Daily Slot Schedule
            </h2>
            <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-800 border border-amber-200">
              Auto-Applies Daily
            </span>
          </div>
          <p className="mb-3 mt-1 text-xs text-stone-500 leading-relaxed">
            Configure your master daily schedule with custom start &amp; end times. Saving will automatically keep these exact timings active for today and all future days.
          </p>

          {/* Overlap Error Warning Banner */}
          {templateValidation.hasOverlap && (
            <div className="mb-3 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-800 flex items-start gap-2">
              <AlertTriangle size={16} className="text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="font-semibold text-red-900">Timing Overlap Detected</p>
                <p className="text-red-700 leading-relaxed">{templateValidation.message}</p>
              </div>
            </div>
          )}

          {/* Timing Templates with Custom Start & End Times */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-[11px] font-medium uppercase tracking-wider text-stone-400">
              <span>Slots ({templates.length})</span>
              <span>Price (₹)</span>
            </div>

            {templates.map((t, i) => {
              const dur = formatDuration(t.start_time, t.end_time);
              const isConflicting =
                templateValidation.conflictingIndices &&
                templateValidation.conflictingIndices.includes(i);

              return (
                <div
                  key={i}
                  className={`rounded-lg border p-2.5 space-y-2 transition ${
                    isConflicting
                      ? "border-red-400 bg-red-50/40 ring-1 ring-red-400/40"
                      : "border-stone-200 bg-stone-50/50 hover:border-amber-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <input
                      type="text"
                      value={t.label}
                      onChange={(e) => {
                        const next = [...templates];
                        next[i] = { ...t, label: e.target.value };
                        setTemplates(next);
                      }}
                      placeholder="e.g. Morning, Afternoon, Evening peak"
                      className="w-full text-xs font-semibold text-stone-800 bg-transparent border-b border-transparent hover:border-stone-300 focus:border-amber-500 focus:bg-white focus:outline-none rounded px-1 py-0.5"
                    />
                    <button
                      onClick={() => setTemplates(templates.filter((_, j) => j !== i))}
                      aria-label="Remove template slot"
                      className="text-stone-400 hover:text-red-500 p-1 shrink-0"
                      title="Remove this slot"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  <div className="grid grid-cols-[1fr_1fr_1.1fr] items-center gap-2">
                    <div>
                      <span className="block text-[10px] text-stone-400 font-medium">Start</span>
                      <input
                        type="time"
                        value={t.start_time.slice(0, 5)}
                        onChange={(e) => {
                          const next = [...templates];
                          next[i] = { ...t, start_time: `${e.target.value}:00` };
                          setTemplates(next);
                        }}
                        className={`w-full ${inputCls}`}
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-stone-400 font-medium">End</span>
                      <input
                        type="time"
                        value={t.end_time.slice(0, 5)}
                        onChange={(e) => {
                          const next = [...templates];
                          next[i] = { ...t, end_time: `${e.target.value}:00` };
                          setTemplates(next);
                        }}
                        className={`w-full ${inputCls}`}
                      />
                    </div>
                    <div>
                      <span className="block text-[10px] text-stone-400 font-medium">Price (₹)</span>
                      <input
                        type="number"
                        min={0}
                        step={50}
                        value={t.base_price}
                        onChange={(e) => {
                          const next = [...templates];
                          next[i] = { ...t, base_price: Number(e.target.value) };
                          setTemplates(next);
                        }}
                        className={`w-full ${inputCls}`}
                      />
                    </div>
                  </div>

                  {dur && (
                    <div className="flex items-center justify-between text-[10px] text-stone-500 pt-0.5 border-t border-stone-200/60 mt-1">
                      <span className="inline-flex items-center gap-1">
                        <Clock size={11} className="text-amber-600" /> Duration:{" "}
                        <strong className="text-stone-700">{dur}</strong>
                      </span>
                      <span className="font-medium text-stone-600">
                        {fmtTime(t.start_time)} – {fmtTime(t.end_time)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-center justify-between">
            <button
              onClick={() =>
                setTemplates([
                  ...templates,
                  {
                    start_time: "10:00:00",
                    end_time: "13:00:00",
                    label: "New Slot",
                    base_price: 1499,
                  },
                ])
              }
              className="flex items-center gap-1 text-xs font-semibold text-amber-700 hover:text-amber-800 hover:underline"
            >
              <Plus size={14} /> Add Slot
            </button>
          </div>

          {/* Master Save & Apply Button */}
          <div className="mt-4 pt-3 border-t border-stone-100">
            <button
              onClick={saveDailySchedule}
              disabled={savingDaily || templateValidation.hasOverlap}
              className="w-full flex items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-amber-700 disabled:opacity-50 transition"
            >
              {savingDaily ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Save size={14} />
              )}
              Save &amp; Apply Schedule to All Days
            </button>
            <p className="mt-1.5 text-[11px] text-center text-stone-400">
              Saves master schedule &amp; immediately updates all future days (existing bookings are preserved).
            </p>
          </div>

          {/* Optional: Custom Date Range Generator Toggle */}
          <div className="mt-4 pt-3 border-t border-stone-100">
            <button
              onClick={() => setShowCustomRange((s) => !s)}
              className="flex items-center justify-between w-full text-xs font-medium text-stone-600 hover:text-stone-900"
            >
              <span className="flex items-center gap-1.5">
                <CalendarPlus size={13} className="text-stone-400" />
                Custom Date Range Generator
              </span>
              <span className="text-[11px] text-amber-700">{showCustomRange ? "Hide" : "Show"}</span>
            </button>

            {showCustomRange && (
              <div className="mt-3 space-y-3 rounded-lg bg-stone-50 p-3">
                <div className="grid grid-cols-2 gap-2">
                  <label className="text-[11px] font-medium text-stone-600">
                    From Date
                    <input
                      type="date"
                      value={from}
                      onChange={(e) => setFrom(e.target.value)}
                      className={`mt-1 w-full bg-white ${inputCls}`}
                    />
                  </label>
                  <label className="text-[11px] font-medium text-stone-600">
                    To Date
                    <input
                      type="date"
                      value={to}
                      onChange={(e) => setTo(e.target.value)}
                      className={`mt-1 w-full bg-white ${inputCls}`}
                    />
                  </label>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[10px] text-stone-500">
                    <span>Quick:</span>
                    <button
                      type="button"
                      onClick={() => {
                        setFrom(today());
                        setTo(addDays(today(), 6));
                      }}
                      className="rounded bg-stone-200 px-1.5 py-0.5 hover:bg-stone-300"
                    >
                      7d
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFrom(today());
                        setTo(addDays(today(), 13));
                      }}
                      className="rounded bg-stone-200 px-1.5 py-0.5 hover:bg-stone-300"
                    >
                      14d
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setFrom(today());
                        setTo(addDays(today(), 29));
                      }}
                      className="rounded bg-stone-200 px-1.5 py-0.5 hover:bg-stone-300"
                    >
                      30d
                    </button>
                  </div>
                  <button
                    onClick={generateCustomRange}
                    disabled={busyRange || templateValidation.hasOverlap}
                    className="flex items-center gap-1 rounded-lg bg-stone-900 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-stone-700 disabled:opacity-50"
                  >
                    {busyRange ? <Loader2 size={11} className="animate-spin" /> : <CalendarPlus size={11} />}
                    Generate
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Add Single Custom Slot Directly */}
        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold text-stone-800">
              <Calendar size={15} className="text-stone-600" /> Create Single Custom Slot
            </h2>
            <button
              onClick={() => setShowAddSingle((s) => !s)}
              className="text-xs font-semibold text-amber-700 hover:underline"
            >
              {showAddSingle ? "Hide" : "+ New Slot"}
            </button>
          </div>

          {showAddSingle && (
            <form onSubmit={createSingleSlot} className="mt-3 space-y-3 border-t border-stone-100 pt-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="text-xs font-medium text-stone-600">
                  Date
                  <input
                    type="date"
                    value={singleDate}
                    onChange={(e) => setSingleDate(e.target.value)}
                    required
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
                <label className="text-xs font-medium text-stone-600">
                  Slot Label
                  <input
                    type="text"
                    value={singleLabel}
                    onChange={(e) => setSingleLabel(e.target.value)}
                    placeholder="e.g. VIP Screening"
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <label className="text-xs font-medium text-stone-600">
                  Start Time
                  <input
                    type="time"
                    value={singleStart}
                    onChange={(e) => setSingleStart(e.target.value)}
                    required
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
                <label className="text-xs font-medium text-stone-600">
                  End Time
                  <input
                    type="time"
                    value={singleEnd}
                    onChange={(e) => setSingleEnd(e.target.value)}
                    required
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
                <label className="text-xs font-medium text-stone-600">
                  Price (₹)
                  <input
                    type="number"
                    min={0}
                    value={singlePrice}
                    onChange={(e) => setSinglePrice(Number(e.target.value))}
                    required
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
              </div>

              <div className="flex items-center justify-between text-[11px] text-stone-500">
                <span>
                  Duration: <strong>{formatDuration(singleStart, singleEnd)}</strong>
                </span>
                <button
                  type="submit"
                  disabled={addingSingle}
                  className="flex items-center gap-1.5 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
                >
                  {addingSingle ? <Loader2 size={12} className="animate-spin" /> : <Plus size={12} />}
                  Add Slot
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Block a Date Section */}
        <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-stone-800">
            <Ban size={15} className="text-red-600" /> Block a date
          </h2>
          <p className="mb-3 mt-1 text-xs text-stone-400">Blocked dates cannot be booked.</p>
          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              value={blockDate}
              onChange={(e) => setBlockDate(e.target.value)}
              className={inputCls}
            />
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
                <li
                  key={b.date}
                  className="flex items-center justify-between rounded-lg bg-stone-50 px-3 py-2 text-xs"
                >
                  <span>
                    {fmtDate(b.date)}{" "}
                    {b.reason && <span className="text-stone-400">— {b.reason}</span>}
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

      {/* Right Column: Upcoming Slots List with Live Duration & Timing Edit */}
      <section className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h2 className="text-sm font-semibold text-stone-800">Upcoming Slots</h2>
            <p className="text-xs text-stone-400">
              View and edit slot timings, duration, pricing, and active status.
            </p>
          </div>
        </div>

        {slots === null ? (
          <div className="flex items-center gap-2 py-8 text-sm text-stone-400">
            <Loader2 size={15} className="animate-spin" /> Loading slots…
          </div>
        ) : grouped.length === 0 ? (
          <p className="rounded-lg bg-stone-50 p-6 text-center text-sm text-stone-400">
            No upcoming slots — save your daily schedule on the left to auto-generate slots.
          </p>
        ) : (
          <div className="max-h-[75vh] space-y-5 overflow-y-auto pr-1">
            {grouped.map(([date, list]) => (
              <div key={date}>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-amber-700">
                  {fmtDate(date)}
                </h3>
                <ul className="space-y-2">
                  {list.map((s) => {
                    const dur = formatDuration(s.start_time, s.end_time);
                    return (
                      <li
                        key={s.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white p-3 text-xs shadow-2xs hover:border-amber-300 transition"
                      >
                        <div className="flex items-center gap-2.5">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-stone-800 text-sm">
                                {fmtTime(s.start_time)} – {fmtTime(s.end_time)}
                              </span>
                              {dur && (
                                <span className="rounded bg-amber-50 border border-amber-200 px-1.5 py-0.5 text-[10px] font-medium text-amber-800">
                                  {dur}
                                </span>
                              )}
                            </div>
                            {s.label && (
                              <span className="text-[11px] text-stone-400">{s.label}</span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="flex items-center gap-1">
                            <span className="text-stone-400">₹</span>
                            <input
                              type="number"
                              min={0}
                              defaultValue={s.base_price}
                              onBlur={(e) => {
                                const v = Number(e.target.value);
                                if (v !== Number(s.base_price))
                                  void patchSlot(s, { base_price: v }, "Price updated.");
                              }}
                              className={`${inputCls} w-20 font-medium`}
                              aria-label="Slot price"
                              title="Edit price"
                            />
                          </span>

                          <button
                            onClick={() => void patchSlot(s, { is_active: !s.is_active })}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide transition ${
                              s.is_active
                                ? "bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                                : "bg-stone-200 text-stone-500 hover:bg-stone-300"
                            }`}
                          >
                            {s.is_active ? "Active" : "Disabled"}
                          </button>

                          {/* Manual Booked / Available Toggle */}
                          <button
                            onClick={() =>
                              void patchSlot(
                                s,
                                { is_booked: !s.is_booked },
                                s.is_booked ? "Slot marked as Available." : "Slot marked as Booked."
                              )
                            }
                            title={
                              s.is_booked
                                ? "Currently Booked. Click to release and make Available."
                                : "Currently Available. Click to manually mark as Booked."
                            }
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide transition ${
                              s.is_booked
                                ? "bg-blue-600 text-white shadow-2xs hover:bg-blue-700"
                                : "border border-stone-300 text-stone-600 hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50"
                            }`}
                          >
                            {s.is_booked ? "Booked" : "Available"}
                          </button>

                          <button
                            onClick={() => openEditSlot(s)}
                            title="Edit slot timings and details"
                            className="rounded-md border border-stone-200 p-1.5 text-stone-500 hover:bg-stone-50 hover:text-stone-800"
                          >
                            <Edit2 size={13} />
                          </button>

                          <button
                            onClick={() => void removeSlot(s.id)}
                            aria-label="Delete slot"
                            title="Delete slot"
                            className="rounded-md border border-stone-200 p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* ───────────────────────────────────────────────────────────── */}
      {/* Edit Slot Timings & Details Modal */}
      {/* ───────────────────────────────────────────────────────────── */}
      {editingSlot && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-sm font-semibold text-stone-800 flex items-center gap-1.5">
                <Clock size={16} className="text-amber-600" /> Edit Slot Timings ({fmtDate(editingSlot.date)})
              </h3>
              <button
                onClick={() => setEditingSlot(null)}
                className="text-stone-400 hover:text-stone-600"
              >
                <X size={15} />
              </button>
            </div>

            <form onSubmit={saveEditedSlot} className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-stone-600">
                  Start Time
                  <input
                    type="time"
                    value={editStart}
                    onChange={(e) => setEditStart(e.target.value)}
                    required
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
                <label className="block text-xs font-medium text-stone-600">
                  End Time
                  <input
                    type="time"
                    value={editEnd}
                    onChange={(e) => setEditEnd(e.target.value)}
                    required
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
              </div>

              <div className="rounded-lg bg-amber-50/70 border border-amber-200/70 p-2.5 text-xs text-amber-900 flex items-center justify-between">
                <span>Calculated Duration:</span>
                <strong className="font-semibold text-amber-800">
                  {formatDuration(editStart, editEnd)}
                </strong>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-medium text-stone-600">
                  Slot Label
                  <input
                    type="text"
                    value={editLabel}
                    onChange={(e) => setEditLabel(e.target.value)}
                    placeholder="e.g. Afternoon Show"
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
                <label className="block text-xs font-medium text-stone-600">
                  Price (₹)
                  <input
                    type="number"
                    min={0}
                    value={editPrice}
                    onChange={(e) => setEditPrice(Number(e.target.value))}
                    required
                    className={`mt-1 w-full ${inputCls}`}
                  />
                </label>
              </div>

              {/* Checkbox to manually mark as booked */}
              <div className="rounded-lg border border-stone-200 bg-stone-50/70 p-3">
                <label className="flex items-center gap-2 text-xs font-medium text-stone-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editIsBooked}
                    onChange={(e) => setEditIsBooked(e.target.checked)}
                    className="h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500"
                  />
                  <span>Mark as Booked (hides slot from public booking)</span>
                </label>
              </div>

              <div className="mt-6 flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingSlot(null)}
                  className="rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="flex items-center gap-1.5 rounded-lg bg-stone-900 px-4 py-2 text-xs font-medium text-white hover:bg-stone-700 disabled:opacity-50"
                >
                  {savingEdit ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
