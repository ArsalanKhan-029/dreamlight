/** Formatting helpers: INR currency, phone/WhatsApp normalization, times, dates. */

import type { BookingStatus } from "./types";

export function inr(n: number): string {
  return "₹" + Number(n || 0).toLocaleString("en-IN");
}

/** Accepts +91 93814 51194, 093814 51194, 91 93814 51194 → 9381451194 (10 digits) or null. */
export function normalizePhone(raw: string): string | null {
  let d = (raw || "").replace(/\D/g, "");
  if (d.length === 12 && d.startsWith("91")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = d.slice(1);
  if (d.length === 10 && /^[6-9]\d{9}$/.test(d)) return d;
  return null;
}

export function isValidEmail(raw: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test((raw || "").trim());
}

/** "18:00:00" | "18:00" → "6:00 PM" */
export function fmtTime(t: string): string {
  const [hStr, mStr] = t.split(":");
  let h = parseInt(hStr, 10);
  const m = mStr || "00";
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m.padStart(2, "0")} ${ampm}`;
}

/** "2026-10-04" → "Sun, 4 Oct" */
export function fmtDate(d: string): string {
  const dt = new Date(d + "T00:00:00");
  if (isNaN(dt.getTime())) return d;
  return dt.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

export function toDateInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(dateStr + "T00:00:00");
  d.setDate(d.getDate() + days);
  return toDateInput(d);
}

export function today(): string {
  return toDateInput(new Date());
}

/** wa.me link with optional pre-filled message. */
export function waLink(number: string, message?: string): string {
  const digits = (number || "").replace(/\D/g, "");
  const withCode = digits.length === 10 ? "91" + digits : digits;
  const base = `https://wa.me/${withCode}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function telLink(number: string): string {
  return `tel:${number.replace(/\s+/g, "")}`;
}

/** Human-readable status text used when pre-filling the customer WhatsApp draft. */
export function statusIntoText(status: BookingStatus): string {
  return status === "confirmed" ? "Booked" : status === "cancelled" ? "Cancelled" : "Pending";
}

export function bookingDraft({
  name,
  phone,
  date,
  start,
  end,
  total,
  status,
}: {
  name: string;
  phone: string;
  date: string;
  start: string;
  end: string;
  total: number;
  status: BookingStatus;
}): string {
  const statusWord = statusIntoText(status);
  const dateStr =
    date && date !== "—"
      ? new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
          weekday: "short",
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : "your date";
  const timeStr = start && end ? `${fmtTime(start)} – ${fmtTime(end)}` : "your slot";
  const amount = inr(total);
  return [
    `Dreamlight booking: ${statusWord}`,
    `Name: ${name}`,
    `Phone: ${phone}`,
    `Date: ${dateStr}`,
    `Time: ${timeStr}`,
    `Amount: ${amount}`,
  ].join("\n");
}

export function toMinutes(t: string): number {
  if (!t) return 0;
  const parts = t.split(":");
  const h = parseInt(parts[0], 10) || 0;
  const m = parseInt(parts[1], 10) || 0;
  return h * 60 + m;
}

export function formatDuration(start: string, end: string): string {
  if (!start || !end) return "";
  const s = toMinutes(start);
  const e = toMinutes(end);
  let diffMin = e - s;
  if (diffMin <= 0) diffMin += 24 * 60; // handles overnight slots (e.g. 22:00 to 01:00)
  const hrs = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hrs > 0 && mins > 0) return `${hrs}h ${mins}m`;
  if (hrs > 0) return `${hrs} hr${hrs > 1 ? "s" : ""}`;
  return `${mins} mins`;
}

export function slotsOverlap(
  startA: string,
  endA: string,
  startB: string,
  endB: string
): boolean {
  const sA = toMinutes(startA);
  let eA = toMinutes(endA);
  const sB = toMinutes(startB);
  let eB = toMinutes(endB);

  if (eA <= sA) eA += 1440;
  if (eB <= sB) eB += 1440;

  const direct = sA < eB && sB < eA;
  const wrap1 = sA + 1440 < eB && sB < eA + 1440;
  const wrap2 = sA < eB + 1440 && sB + 1440 < eA;

  return direct || wrap1 || wrap2;
}

export interface OverlapValidation {
  hasOverlap: boolean;
  message?: string;
  conflictingIndices?: [number, number];
}

export function validateTemplateOverlaps(
  templates: { start_time: string; end_time: string; label?: string }[]
): OverlapValidation {
  for (let i = 0; i < templates.length; i++) {
    const t1 = templates[i];
    const s1 = t1.start_time.slice(0, 5);
    const e1 = t1.end_time.slice(0, 5);

    if (s1 === e1) {
      return {
        hasOverlap: true,
        conflictingIndices: [i, i],
        message: `Slot #${i + 1} (${t1.label || "Slot"}) has the same start and end time (${fmtTime(s1)}). Duration must be greater than 0.`,
      };
    }

    for (let j = i + 1; j < templates.length; j++) {
      const t2 = templates[j];
      const s2 = t2.start_time.slice(0, 5);
      const e2 = t2.end_time.slice(0, 5);

      if (slotsOverlap(s1, e1, s2, e2)) {
        return {
          hasOverlap: true,
          conflictingIndices: [i, j],
          message: `Timing overlap detected: "${t1.label || `Slot #${i + 1}`}" (${fmtTime(s1)} – ${fmtTime(e1)}) overlaps with "${t2.label || `Slot #${j + 1}`}" (${fmtTime(s2)} – ${fmtTime(e2)}). Please adjust the times so they do not overlap.`,
        };
      }
    }
  }
  return { hasOverlap: false };
}
