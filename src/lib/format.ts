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
  const dateStr = date && date !== "—" ? new Date(date + "T00:00:00").toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }) : "your date";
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
