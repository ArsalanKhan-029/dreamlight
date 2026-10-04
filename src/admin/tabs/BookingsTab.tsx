import { useCallback, useEffect, useMemo, useState } from "react";
import { Download, Loader2, MessageCircle, Search } from "lucide-react";
import { api } from "../../lib/data";
import type { Booking, BookingStatus } from "../../lib/types";
import { fmtDate, fmtTime, inr, waLink, bookingDraft } from "../../lib/format";
import { useToast } from "../../context/ToastContext";

const STATUS_STYLES: Record<BookingStatus, string> = {
  pending: "bg-amber-100 text-amber-700",
  confirmed: "bg-emerald-100 text-emerald-700",
  cancelled: "bg-stone-200 text-stone-500",
};

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return /[\",\n]/.test(s) ? `"${s.replace(/\"/g, '""')}"` : s;
}

export default function BookingsTab() {
  const { push } = useToast();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<"all" | BookingStatus>("all");
  const [date, setDate] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      setBookings(await api.listBookings());
    } catch (e) {
      push(String(e), "error");
      setBookings([]);
    }
  }, [push]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const filtered = useMemo(() => {
    if (!bookings) return [];
    const q = search.trim().toLowerCase();
    return bookings.filter((b) => {
      if (status !== "all" && b.status !== status) return false;
      if (date && b.slot?.date !== date) return false;
      if (q) {
        const hay = `${b.name} ${b.email} ${b.phone}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bookings, search, status, date]);

  async function setStatus_(id: string, s: BookingStatus) {
    setBusyId(id);
    const res = await api.updateBookingStatus(id, s);
    setBusyId(null);
    if (res.error) return push(res.error, "error");
    push(`Booking ${s}.`, "success");
    await reload();
  }

  function exportCsv() {
    const header = [
      "Booking ID",
      "Name",
      "Email",
      "Phone",
      "Date",
      "Time",
      "Add-ons",
      "Addon total",
      "Total",
      "Status",
      "Booked on",
    ];
    const rows = filtered.map((b) => [
      b.id,
      b.name,
      b.email,
      b.phone,
      b.slot?.date ?? "",
      b.slot ? `${b.slot.start_time} - ${b.slot.end_time}` : "",
      (b.addons ?? []).map((a) => `${a.name} (${inr(a.price)})`).join("; "),
      b.addon_total,
      b.total_amount,
      b.status,
      new Date(b.created_at).toLocaleString("en-IN"),
    ]);
    const csv = [header, ...rows].map((r) => r.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `dreamlight-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    push(`Exported ${rows.length} bookings.`, "success");
  }

  const totals = bookings ?? [];
  const counts = {
    all: totals.length,
    pending: totals.filter((b) => b.status === "pending").length,
    confirmed: totals.filter((b) => b.status === "confirmed").length,
    cancelled: totals.filter((b) => b.status === "cancelled").length,
  };

  const inputCls =
    "rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none";

  return (
    <section className="rounded-xl border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-stone-700">Customers &amp; bookings</h2>
          <p className="mt-1 text-xs text-stone-400">
            {counts.all} total · {counts.pending} pending · {counts.confirmed} confirmed ·{" "}
            {counts.cancelled} cancelled
          </p>
        </div>
        <button
          onClick={exportCsv}
          disabled={!filtered.length}
          className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-2 text-xs font-medium text-stone-600 hover:bg-stone-50 disabled:opacity-40"
        >
          <Download size={13} /> Export CSV
        </button>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <span className="flex flex-1 items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 min-w-[200px]">
          <Search size={13} className="text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, phone or email…"
            className="w-full text-xs focus:outline-none"
            aria-label="Search bookings"
          />
        </span>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value as typeof status)}
          className={inputCls}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="cancelled">Cancelled</option>
        </select>
        <input
          type="date"
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className={inputCls}
          aria-label="Filter by date"
        />
        {(search || date || status !== "all") && (
          <button
            onClick={() => {
              setSearch("");
              setDate("");
              setStatus("all");
            }}
            className="text-xs text-stone-400 underline hover:text-stone-600"
          >
            Clear
          </button>
        )}
      </div>

      {bookings === null ? (
        <div className="flex items-center gap-2 py-10 text-sm text-stone-400">
          <Loader2 size={15} className="animate-spin" /> Loading bookings…
        </div>
      ) : filtered.length === 0 ? (
        <p className="rounded-lg bg-stone-50 p-8 text-center text-sm text-stone-400">
          {bookings.length === 0
            ? "No bookings yet — they'll appear here the moment someone books."
            : "No bookings match these filters."}
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[860px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-[10px] uppercase tracking-wider text-stone-400">
                <th className="py-2 pr-3">Customer</th>
                <th className="py-2 pr-3">Slot</th>
                <th className="py-2 pr-3">Add-ons</th>
                <th className="py-2 pr-3">Total</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2 pr-3">Booked on</th>
                <th className="py-2 pr-3">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id} className="border-b border-stone-100 align-top hover:bg-stone-50/70">
                  <td className="py-3 pr-3">
                    <span className="block font-medium text-stone-700">{b.name}</span>
                    <span className="block text-stone-400">{b.email}</span>
                    <a
                      href={waLink(b.phone)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-0.5 inline-flex items-center gap-1 text-emerald-700 hover:underline"
                      title="Chat on WhatsApp"
                    >
                      <MessageCircle size={11} /> +91 {b.phone}
                    </a>
                  </td>
                  <td className="py-3 pr-3">
                    <span className="block font-medium text-stone-600">
                      {b.slot ? fmtDate(b.slot.date) : "—"}
                    </span>
                    <span className="block text-stone-400">
                      {b.slot ? `${fmtTime(b.slot.start_time)} – ${fmtTime(b.slot.end_time)}` : ""}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-stone-500">
                    {(b.addons ?? []).length === 0
                      ? "—"
                      : (b.addons ?? []).map((a) => a.name).join(", ")}
                  </td>
                  <td className="py-3 pr-3 font-medium text-stone-700">{inr(b.total_amount)}</td>
                  <td className="py-3 pr-3">
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${STATUS_STYLES[b.status]}`}
                    >
                      {b.status}
                    </span>
                  </td>
                  <td className="py-3 pr-3 text-stone-400">
                    {new Date(b.created_at).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                    })}
                  </td>
                  <td className="py-3 pr-3">
                    <span className="flex flex-wrap items-center gap-1.5">
                      {b.status !== "cancelled" && (
                        <button
                          onClick={() => {
                            void setStatus_(b.id, "confirmed");
                            const url = waLink(
                              b.phone,
                              bookingDraft({
                                name: b.name,
                                phone: b.phone,
                                date: b.slot?.date ?? "",
                                start: b.slot?.start_time ?? "",
                                end: b.slot?.end_time ?? "",
                                total: b.total_amount,
                                status: "confirmed",
                              })
                            );
                            window.open(url, "_blank", "noopener,noreferrer");
                          }}
                          disabled={busyId === b.id}
                          className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-emerald-700 disabled:opacity-40"
                        >
                          Confirm &amp; draft
                        </button>
                      )}
                      {b.status !== "confirmed" && (
                        <button
                          onClick={() => {
                            void setStatus_(b.id, "cancelled");
                            const url = waLink(
                              b.phone,
                              bookingDraft({
                                name: b.name,
                                phone: b.phone,
                                date: b.slot?.date ?? "",
                                start: b.slot?.start_time ?? "",
                                end: b.slot?.end_time ?? "",
                                total: b.total_amount,
                                status: "cancelled",
                              })
                            );
                            window.open(url, "_blank", "noopener,noreferrer");
                          }}
                          disabled={busyId === b.id}
                          className="rounded-lg border border-stone-300 px-2.5 py-1.5 text-[11px] text-stone-500 hover:bg-stone-100 disabled:opacity-40"
                        >
                          Cancel &amp; draft
                        </button>
                      )}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
