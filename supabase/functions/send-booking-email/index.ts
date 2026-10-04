// Dreamlight — booking confirmation emails
//
// Sends:
//   1. A confirmation email to the customer
//   2. A notification email to the admin
//
// Required secret (set with:  supabase secrets set RESEND_API_KEY=...):
//   RESEND_API_KEY      — Resend API key (https://resend.com). Get a free key,
//                         verify your sending domain, then paste it here.
// Optional secrets:
//   BOOKING_FROM_EMAIL  — verified sender, e.g. bookings@yourdomain.com
//   ADMIN_NOTIFY_EMAIL  — where booking notifications go, e.g. owner@gmail.com
//
// Deploy: supabase functions deploy send-booking-email
// The client calls this automatically after a successful booking; failures here
// never block the booking itself.

import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const FROM = Deno.env.get("BOOKING_FROM_EMAIL") ?? "Dreamlight <onboarding@resend.dev>";
const ADMIN = Deno.env.get("ADMIN_NOTIFY_EMAIL") ?? "";

interface Receipt {
  id: string;
  total: number;
  status: string;
  slot: { date: string; start: string; end: string; label: string | null };
  name: string;
  email: string;
  phone: string;
  addons: { name: string; price: number }[];
}

function fmt(t: string): string {
  const [hStr, m] = t.split(":");
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? "PM" : "AM";
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

function customerHtml(b: Receipt): string {
  const addonRows = b.addons.length
    ? b.addons.map((a) => `<tr><td>${a.name}</td><td style="text-align:right">₹${a.price}</td></tr>`).join("")
    : `<tr><td colspan="2" style="color:#888">No add-ons</td></tr>`;
  return `
  <div style="font-family:Georgia,serif;background:#0d0c0b;color:#f4efe6;padding:32px;border-radius:16px">
    <h1 style="color:#d8ab5f;margin:0 0 4px">Dreamlight</h1>
    <p style="color:#a49b8d;margin-top:0">Private Theatre · Hyderabad</p>
    <h2 style="font-weight:normal">Hi ${b.name}, your slot is reserved 🎬</h2>
    <p>Booking <strong style="color:#d8ab5f">#${b.id.slice(0, 8).toUpperCase()}</strong> — we'll confirm on WhatsApp shortly.</p>
    <table style="width:100%;border-collapse:collapse;font-family:Inter,sans-serif;font-size:14px">
      <tr><td style="padding:6px 0;color:#a49b8d">Date</td><td style="text-align:right">${b.slot.date}</td></tr>
      <tr><td style="padding:6px 0;color:#a49b8d">Time</td><td style="text-align:right">${fmt(b.slot.start)} – ${fmt(b.slot.end)}</td></tr>
      <tr><td style="padding:6px 0;color:#a49b8d">Phone</td><td style="text-align:right">+91 ${b.phone}</td></tr>
      ${addonRows}
      <tr><td style="padding:12px 0 0;border-top:1px solid #333"><strong>Total</strong></td><td style="text-align:right;padding-top:12px;border-top:1px solid #333"><strong style="color:#d8ab5f">₹${b.total}</strong></td></tr>
    </table>
    <p style="font-family:Inter,sans-serif;font-size:12px;color:#a49b8d;margin-top:24px">
      Need to change plans? Cancel or reschedule at least 24 hours ahead for a full refund.
    </p>
  </div>`;
}

async function send(to: string, subject: string, html: string): Promise<string | null> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: FROM, to: [to], subject, html }),
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Resend ${res.status}: ${body}`);
    return `Resend ${res.status}`;
  }
  return null;
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }
  if (!req.headers.get("Authorization")) {
    return new Response("Unauthorized", { status: 401 });
  }

  let booking: Receipt;
  try {
    const body = await req.json();
    booking = body.booking;
    if (!booking?.email || !booking?.id) throw new Error("missing booking");
  } catch {
    return new Response(JSON.stringify({ error: "Invalid payload" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  if (!RESEND_API_KEY) {
    // Graceful no-op until the key is configured — bookings are never blocked.
    return new Response(
      JSON.stringify({ skipped: true, reason: "RESEND_API_KEY not set" }),
      { status: 200, headers: { "Content-Type": "application/json" } }
    );
  }

  const results = await Promise.allSettled([
    send(
      booking.email,
      `Booking ${booking.id.slice(0, 8).toUpperCase()} — Dreamlight Private Theatre`,
      customerHtml(booking)
    ),
    ADMIN
      ? send(
          ADMIN,
          `New booking: ${booking.name} · ₹${booking.total}`,
          `<p><strong>${booking.name}</strong> (+91 ${booking.phone}) booked ${booking.slot.date} ${fmt(booking.slot.start)}–${fmt(booking.slot.end)} for <strong>₹${booking.total}</strong>.</p>
           <p>Add-ons: ${booking.addons.map((a) => a.name).join(", ") || "none"}<br>Status: ${booking.status}</p>`
        )
      : Promise.resolve("no admin email configured"),
  ]);

  const errors = results.filter((r) => r.status === "rejected").length;
  return new Response(JSON.stringify({ ok: errors === 0 }), {
    status: 200,
    headers: { "Content-Type": "application/json" },
  });
});
