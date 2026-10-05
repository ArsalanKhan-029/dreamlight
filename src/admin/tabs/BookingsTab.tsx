import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  History,
  Loader2,
  MessageCircle,
  Phone,
  Search,
  XCircle,
} from "lucide-react";
import { api } from "../../lib/data";
import type { Booking, BookingStatus } from "../../lib/types";
import { fmtDate, fmtTime, inr, telLink, today, waLink } from "../../lib/format";
import { useToast } from "../../context/ToastContext";

const STATUS_STYLES: Record<BookingStatus, string> = {
  pending: "bg-amber-100 text-amber-800 border border-amber-300",
  confirmed: "bg-emerald-100 text-emerald-800 border border-emerald-300",
  cancelled: "bg-stone-200 text-stone-600 border border-stone-300",
};

function csvEscape(v: unknown): string {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export default function BookingsTab() {
  const { push } = useToast();
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const [viewSection, setViewSection] = useState<"upcoming" | "history">("upcoming");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | BookingStatus>("all");
  const [dateFilter, setDateFilter] = useState("");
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

  const t0 = today();

  // Partition bookings into Upcoming vs History
  // Upcoming: status != cancelled AND (slot.date >= today or pending)
  // History: status == cancelled OR (slot.date < today)
  const { upcomingList, historyList } = useMemo(() => {
    if (!bookings) return { upcomingList: [], historyList: [] };

    const upcoming: Booking[] = [];
    const history: Booking[] = [];

    for (const b of bookings) {
      if (b.status === "cancelled") {
        history.push(b);
      } else if (b.slot && b.slot.date < t0) {
        history.push(b);
      } else {
        upcoming.push(b);
      }
    }

    return { upcomingList: upcoming, historyList: history };
  }, [bookings, t0]);

  const currentList = viewSection === "upcoming" ? upcomingList : historyList;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return currentList.filter((b) => {
      if (statusFilter !== "all" && b.status !== statusFilter) return false;
      if (dateFilter && b.slot?.date !== dateFilter) return false;
      if (q) {
        const hay = `${b.name} ${b.email} ${b.phone} ${b.id}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [currentList, search, statusFilter, dateFilter]);

  function getDraftMessage(b: Booking, s: "confirmed" | "cancelled"): string {
    const slotDate = b.slot ? fmtDate(b.slot.date) : "your booking date";
    const slotTime = b.slot ? `${fmtTime(b.slot.start_time)} – ${fmtTime(b.slot.end_time)}` : "";
    const slotInfo = slotTime ? `${slotDate} (${slotTime})` : slotDate;
    const addOns = (b.addons ?? []).map((a) => a.name).join(", ");

    if (s === "confirmed") {
      return (
        `Hello ${b.name},\n\n` +
        `🎉 Great news! Your booking at *Dreamlight Private Theatre* has been *CONFIRMED*.\n\n` +
        `📅 *Date & Time:* ${slotInfo}\n` +
        (addOns ? `🍿 *Add-ons:* ${addOns}\n` : "") +
        `💰 *Total Amount:* ${inr(b.total_amount)}\n` +
        `📍 *Location:* Post Office, Kapala Nagar, Hydershakote, Sun City, Hyderabad (https://maps.google.com/?q=post+office+Kapala+nagar+Hydershakote+Sun+City+Hyderabad+Telangana+500091)\n\n` +
        `We look forward to hosting you! If you have any questions or special requests, please let us know.`
      );
    } else {
      return (
        `Hello ${b.name},\n\n` +
        `Your booking at *Dreamlight Private Theatre* for ${slotInfo} has been *CANCELLED*.\n\n` +
        `If you have any questions, need assistance, or would like to reschedule, please reply to this message!`
      );
    }
  }

  async function setStatus_(b: Booking, s: BookingStatus) {
    setBusyId(b.id);
    const res = await api.updateBookingStatus(b.id, s);
    setBusyId(null);
    if (res.error) return push(res.error, "error");

    if (s === "cancelled") {
      push(`Booking cancelled and moved to History. Redirecting to WhatsApp…`, "info");
    } else {
      push(`Booking confirmed. Redirecting to WhatsApp…`, "success");
    }
    await reload();

    if (b.phone && (s === "confirmed" || s === "cancelled")) {
      const msg = getDraftMessage(b, s);
      const url = waLink(b.phone, msg);
      window.open(url, "_blank", "noopener,noreferrer");
    }
  }

  function exportCsv() {
    const header = [
      "Booking ID",
      "Section",
      "Name",
      "Email",
      "Phone",
      "Slot Date",
      "Slot Time",
      "Slot Label",
      "Add-ons",
      "Addon Total",
      "Total Amount",
      "Status",
      "Booked On",
    ];
    const rows = filtered.map((b) => [
      b.id,
      viewSection.toUpperCase(),
      b.name,
      b.email,
      b.phone,
      b.slot?.date ?? "",
      b.slot ? `${b.slot.start_time} - ${b.slot.end_time}` : "",
      b.slot?.label ?? "",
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
    a.download = `dreamlight-${viewSection}-bookings-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    push(`Exported ${rows.length} ${viewSection} bookings.`, "success");
  }

  const allBookings = bookings ?? [];
  const counts = {
    total: allBookings.length,
    upcoming: upcomingList.length,
    history: historyList.length,
    pending: upcomingList.filter((b) => b.status === "pending").length,
    confirmed: upcomingList.filter((b) => b.status === "confirmed").length,
    cancelled: allBookings.filter((b) => b.status === "cancelled").length,
  };

  const inputCls =
    "rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-amber-500 focus:outline-none";

  return (
    <div className="space-y-6">
      {/* Metric summary banner */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs">
          <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Upcoming Bookings
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-stone-800">{counts.upcoming}</span>
            {counts.pending > 0 && (
              <span className="text-xs font-semibold text-amber-600">
                ({counts.pending} pending)
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs">
          <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            History &amp; Past
          </span>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-stone-800">{counts.history}</span>
            {counts.cancelled > 0 && (
              <span className="text-xs font-semibold text-stone-500">
                ({counts.cancelled} cancelled)
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs">
          <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Confirmed Slots
          </span>
          <div className="mt-1 text-2xl font-bold text-emerald-700">{counts.confirmed}</div>
        </div>

        <div className="rounded-xl border border-stone-200 bg-white p-4 shadow-2xs">
          <span className="text-[11px] font-medium uppercase tracking-wider text-stone-400">
            Total All-Time
          </span>
          <div className="mt-1 text-2xl font-bold text-stone-800">{counts.total}</div>
        </div>
      </div>

      {/* Main Section */}
      <section className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm">
        {/* Navigation Tabs between Upcoming Bookings and History */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 pb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setViewSection("upcoming");
                setStatusFilter("all");
              }}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                viewSection === "upcoming"
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              <Calendar size={15} />
              <span>Upcoming Bookings</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  viewSection === "upcoming"
                    ? "bg-stone-800 text-amber-300"
                    : "bg-stone-200 text-stone-700"
                }`}
              >
                {counts.upcoming}
              </span>
            </button>

            <button
              onClick={() => {
                setViewSection("history");
                setStatusFilter("all");
              }}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition ${
                viewSection === "history"
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200"
              }`}
            >
              <History size={15} />
              <span>History (Past &amp; Cancelled)</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  viewSection === "history"
                    ? "bg-stone-800 text-stone-300"
                    : "bg-stone-200 text-stone-700"
                }`}
              >
                {counts.history}
              </span>
            </button>
          </div>

          <button
            onClick={exportCsv}
            disabled={!filtered.length}
            className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3.5 py-2 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-40"
          >
            <Download size={13} /> Export {viewSection === "upcoming" ? "Upcoming" : "History"} CSV
          </button>
        </div>

        {/* Filters */}
        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <span className="flex flex-1 items-center gap-2 rounded-lg border border-stone-300 px-3 py-2 min-w-[220px]">
            <Search size={14} className="text-stone-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by customer name, phone, email, or ID…"
              className="w-full text-xs focus:outline-none"
              aria-label="Search bookings"
            />
          </span>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className={inputCls}
            aria-label="Filter by status"
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="confirmed">Confirmed</option>
            <option value="cancelled">Cancelled</option>
          </select>

          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className={inputCls}
            aria-label="Filter by date"
          />

          {(search || dateFilter || statusFilter !== "all") && (
            <button
              onClick={() => {
                setSearch("");
                setDateFilter("");
                setStatusFilter("all");
              }}
              className="text-xs text-amber-700 underline hover:text-amber-800"
            >
              Clear filters
            </button>
          )}
        </div>

        {/* List Content */}
        {bookings === null ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-stone-400">
            <Loader2 size={16} className="animate-spin" /> Loading bookings…
          </div>
        ) : filtered.length === 0 ? (
          <div className="mt-6 rounded-xl border border-stone-100 bg-stone-50/60 p-12 text-center">
            <p className="text-sm font-medium text-stone-600">
              {viewSection === "upcoming"
                ? "No upcoming bookings found."
                : "No history or cancelled bookings found."}
            </p>
            <p className="mt-1 text-xs text-stone-400">
              {search || dateFilter || statusFilter !== "all"
                ? "Try clearing your filters to see more bookings."
                : viewSection === "upcoming"
                ? "New customer bookings will appear here instantly."
                : "Cancelled or completed bookings will be preserved in this history log."}
            </p>
          </div>
        ) : (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[920px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-stone-200 text-[10px] uppercase tracking-wider text-stone-400">
                  <th className="py-2.5 pr-3">Customer Info</th>
                  <th className="py-2.5 pr-3">Booked Slot</th>
                  <th className="py-2.5 pr-3">Add-ons</th>
                  <th className="py-2.5 pr-3">Total Amount</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">Booked Date</th>
                  <th className="py-2.5 pr-3 text-right">Actions &amp; WhatsApp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {filtered.map((b) => {
                  const draftConfirm = getDraftMessage(b, "confirmed");
                  const draftCancel = getDraftMessage(b, "cancelled");

                  return (
                    <tr
                      key={b.id}
                      className={`align-top transition hover:bg-stone-50/80 ${
                        b.status === "cancelled" ? "bg-stone-50/40 opacity-85" : ""
                      }`}
                    >
                      {/* Customer Info */}
                      <td className="py-3.5 pr-3">
                        <span className="block font-semibold text-stone-800 text-sm">
                          {b.name}
                        </span>
                        <span className="block text-[11px] text-stone-400">{b.email}</span>
                        <div className="mt-1.5 flex items-center gap-2">
                          <a
                            href={waLink(b.phone)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 hover:bg-emerald-100 transition"
                            title="Open WhatsApp Chat"
                          >
                            <MessageCircle size={11} /> +91 {b.phone}
                          </a>
                          <a
                            href={telLink(b.phone)}
                            className="inline-flex items-center gap-1 rounded-md bg-stone-100 border border-stone-200 px-1.5 py-0.5 text-[11px] text-stone-600 hover:bg-stone-200"
                            title="Call customer"
                          >
                            <Phone size={10} />
                          </a>
                        </div>
                        <span className="mt-1 block text-[10px] text-stone-400 font-mono">
                          ID: {b.id.slice(0, 8).toUpperCase()}
                        </span>
                      </td>

                      {/* Slot info */}
                      <td className="py-3.5 pr-3">
                        <div className="font-semibold text-stone-800">
                          {b.slot ? fmtDate(b.slot.date) : "—"}
                        </div>
                        <div className="text-stone-600 font-medium">
                          {b.slot
                            ? `${fmtTime(b.slot.start_time)} – ${fmtTime(b.slot.end_time)}`
                            : ""}
                        </div>
                        {b.slot?.label && (
                          <span className="mt-0.5 inline-block rounded bg-stone-100 px-1.5 py-0.5 text-[10px] text-stone-600 font-medium">
                            {b.slot.label}
                          </span>
                        )}
                      </td>

                      {/* Add-ons */}
                      <td className="py-3.5 pr-3 text-stone-600">
                        {(b.addons ?? []).length === 0 ? (
                          <span className="text-stone-400">None</span>
                        ) : (
                          <ul className="space-y-0.5">
                            {(b.addons ?? []).map((a, i) => (
                              <li key={i} className="text-[11px]">
                                • {a.name}{" "}
                                <span className="text-stone-400">({inr(a.price)})</span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </td>

                      {/* Total */}
                      <td className="py-3.5 pr-3 font-semibold text-stone-800 text-sm">
                        {inr(b.total_amount)}
                      </td>

                      {/* Status */}
                      <td className="py-3.5 pr-3">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                            STATUS_STYLES[b.status]
                          }`}
                        >
                          {b.status === "confirmed" && <CheckCircle2 size={11} />}
                          {b.status === "pending" && <Clock size={11} />}
                          {b.status === "cancelled" && <XCircle size={11} />}
                          {b.status}
                        </span>
                      </td>

                      {/* Booked on */}
                      <td className="py-3.5 pr-3 text-stone-400 text-[11px]">
                        {new Date(b.created_at).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 pr-3 text-right">
                        <div className="flex flex-col items-end gap-1.5">
                          {b.status !== "confirmed" && (
                            <button
                              onClick={() => void setStatus_(b, "confirmed")}
                              disabled={busyId === b.id}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white shadow-2xs hover:bg-emerald-700 disabled:opacity-50"
                              title="Confirm booking and redirect to WhatsApp"
                            >
                              <CheckCircle2 size={12} />
                              {b.status === "cancelled" ? "Re-Confirm" : "Confirm & WhatsApp"}
                            </button>
                          )}

                          {b.status !== "cancelled" && (
                            <button
                              onClick={() => {
                                if (
                                  confirm(
                                    `Cancel booking for ${b.name}? This booking will be moved to History and the customer notified via WhatsApp.`
                                  )
                                ) {
                                  void setStatus_(b, "cancelled");
                                }
                              }}
                              disabled={busyId === b.id}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/60 px-2.5 py-1 text-[11px] font-medium text-red-700 hover:bg-red-100 hover:border-red-300 disabled:opacity-50"
                              title="Cancel this booking and move to History"
                            >
                              <XCircle size={11} /> Cancel Booking
                            </button>
                          )}

                          {/* Direct WhatsApp draft button if already confirmed/cancelled */}
                          {b.status === "confirmed" && (
                            <a
                              href={waLink(b.phone, draftConfirm)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700 hover:underline"
                            >
                              <MessageCircle size={11} /> Send Confirmation Msg
                            </a>
                          )}
                          {b.status === "cancelled" && (
                            <a
                              href={waLink(b.phone, draftCancel)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-stone-500 hover:underline"
                            >
                              <MessageCircle size={11} /> Send Cancellation Msg
                            </a>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
