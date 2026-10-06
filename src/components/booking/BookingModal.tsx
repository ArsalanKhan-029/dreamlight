import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Loader2,
  MessageCircle,
  Phone,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useBooking } from "../../context/BookingContext";
import { useContact, useSettings } from "../../context/SettingsContext";
import { useToast } from "../../context/ToastContext";
import { api } from "../../lib/data";
import type { BlockedDate, BookingReceipt, Slot } from "../../lib/types";
import {
  addDays,
  fmtDate,
  fmtTime,
  inr,
  isValidEmail,
  normalizePhone,
  telLink,
  today,
  waLink,
} from "../../lib/format";

type Step = "slot" | "details" | "addons" | "review" | "done";

const STEPS: { key: Step; label: string }[] = [
  { key: "slot", label: "Select slot" },
  { key: "details", label: "Your details" },
  { key: "addons", label: "Add-ons" },
  { key: "review", label: "Confirm" },
];

const RAZORPAY_ENABLED = import.meta.env.VITE_RAZORPAY_ENABLED === "true";

export default function BookingModal() {
  const { isOpen, closeBooking } = useBooking();
  const { addons, showSlotPrices, showAddonPrices } = useSettings();
  const { call, whatsapp } = useContact();
  const { push } = useToast();

  const [step, setStep] = useState<Step>("slot");
  const [date, setDate] = useState(today());
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [blocked, setBlocked] = useState<BlockedDate[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [detailsErrors, setDetailsErrors] = useState<Record<string, string>>({});
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [receipt, setReceipt] = useState<BookingReceipt | null>(null);
  const [honeypot, setHoneypot] = useState("");
  const formTs = useRef(Date.now());

  const days = useMemo(() => {
    const t0 = today();
    return Array.from({ length: 14 }, (_, i) => addDays(t0, i));
  }, []);

  // ── open/close lifecycle: reset for a fresh session each time it opens ──
  useEffect(() => {
    if (isOpen) {
      formTs.current = Date.now();
      setStep("slot");
      setDate(today());
      setSlot(null);
      setSelectedAddons([]);
      setName("");
      setEmail("");
      setPhone("");
      setDetailsErrors({});
      setFormError("");
      setReceipt(null);
      setHoneypot("");
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // ── blocked dates for the visible range ──
  useEffect(() => {
    if (!isOpen) return;
    let alive = true;
    api
      .getBlockedDates(days[0], days[days.length - 1])
      .then((b) => alive && setBlocked(b))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [isOpen, days]);

  // ── load + realtime-subscribe slots for the chosen date ──
  const loadSlots = useCallback(async () => {
    setSlotsLoading(true);
    try {
      const list = await api.getSlots(date);
      setSlots(list);
      setSlot((current) => {
        if (!current) return current;
        const still = list.find((s) => s.id === current.id);
        if (!still || still.is_booked || !still.is_active) {
          push("Your selected slot was just booked — please pick another.", "error");
          return null;
        }
        return still;
      });
    } catch {
      push("Could not load slots — check your connection.", "error");
    } finally {
      setSlotsLoading(false);
    }
  }, [date, push]);

  useEffect(() => {
    if (!isOpen || step === "done") return;
    void loadSlots();
    const unsub = api.subscribeSlots(date, () => void loadSlots());
    return unsub;
  }, [isOpen, step, date, loadSlots]);

  // Esc closes
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeBooking();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, closeBooking]);

  const chosenAddons = addons.filter((a) => selectedAddons.includes(a.id));
  const addonTotal = chosenAddons.reduce((sum, a) => sum + Number(a.price), 0);
  const total = Number(slot?.base_price ?? 0) + addonTotal;
  const isBlockedDay = blocked.some((b) => b.date === date);

  const dateLabel = fmtDate(date);
  const stepIndex = Math.max(0, STEPS.findIndex((s) => s.key === step));

  // ── step validation ──
  function validateDetails(): boolean {
    const errs: Record<string, string> = {};
    if (name.trim().length < 2) errs.name = "Please enter your full name.";
    if (!isValidEmail(email)) errs.email = "Enter a valid email address.";
    if (!normalizePhone(phone)) errs.phone = "Enter a valid 10-digit Indian mobile number.";
    setDetailsErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function submit() {
    if (!slot) return;
    setSubmitting(true);
    setFormError("");
    const res = await api.createBooking({
      slot,
      name,
      email: email.trim(),
      phone: normalizePhone(phone) ?? phone,
      addonIds: selectedAddons,
      honeypot,
      formTs: formTs.current,
    });
    setSubmitting(false);

    if (res.ok) {
      setReceipt(res.receipt);
      setStep("done");

      // Directly redirect to WhatsApp with pre-filled booking draft
      if (res.receipt) {
        const priceLine = showSlotPrices
          ? `Total: ${inr(res.receipt.total)}`
          : "Pricing: Special price request on Call / WhatsApp";

        const msg = [
          showSlotPrices
            ? "Hi Dreamlight! I'd like to confirm my booking 🎬"
            : "Hi Dreamlight! I'd like to confirm my booking and know the special price for my slot 🎬",
          `Booking ID: ${res.receipt.id.slice(0, 8).toUpperCase()}`,
          `Date: ${fmtDate(res.receipt.slot.date)}`,
          `Time: ${fmtTime(res.receipt.slot.start)} – ${fmtTime(res.receipt.slot.end)}`,
          res.receipt.slot.label ? `Slot: ${res.receipt.slot.label}` : null,
          `Name: ${res.receipt.name}`,
          `Phone: +91 ${res.receipt.phone}`,
          res.receipt.addons.length
            ? `Add-ons: ${res.receipt.addons.map((a) => a.name).join(", ")}`
            : "Add-ons: none",
          priceLine,
        ]
          .filter(Boolean)
          .join("\n");

        const url = waLink(whatsapp, msg);
        window.open(url, "_blank", "noopener,noreferrer");
      }
      return;
    }
    if (res.code === "SLOT_TAKEN") {
      push(res.message, "error");
      setStep("slot");
      setSlot(null);
      void loadSlots();
      return;
    }
    if (res.code === "VALIDATION") {
      push(res.message, "error");
      setStep("details");
      return;
    }
    setFormError(res.message);
  }

  const waMessage = receipt
    ? [
        showSlotPrices
          ? "Hi Dreamlight! I'd like to confirm my booking 🎬"
          : "Hi Dreamlight! I'd like to confirm my booking and know the special price for my slot 🎬",
        `Booking ID: ${receipt.id.slice(0, 8).toUpperCase()}`,
        `Date: ${fmtDate(receipt.slot.date)}`,
        `Time: ${fmtTime(receipt.slot.start)} – ${fmtTime(receipt.slot.end)}`,
        receipt.slot.label ? `Slot: ${receipt.slot.label}` : null,
        `Name: ${receipt.name}`,
        `Phone: +91 ${receipt.phone}`,
        receipt.addons.length
          ? `Add-ons: ${receipt.addons.map((a) => a.name).join(", ")}`
          : "Add-ons: none",
        showSlotPrices
          ? `Total: ${inr(receipt.total)}`
          : "Pricing: Special price request on Call / WhatsApp",
      ]
        .filter(Boolean)
        .join("\n")
    : "";

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-night/80 backdrop-blur-sm" onClick={closeBooking} />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Book your slot"
        className="relative flex max-h-[94vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-cream/15 bg-night-soft shadow-2xl sm:rounded-3xl"
      >
        {/* Header + stepper */}
        <div className="border-b border-cream/10 px-5 pb-4 pt-5 sm:px-7">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-[10px] uppercase tracking-[0.25em] text-gold">Dreamlight</p>
              <h2 className="font-display text-2xl text-cream">
                {step === "done" ? "You're booked!" : "Book Your Slot"}
              </h2>
            </div>
            <button
              onClick={closeBooking}
              aria-label="Close booking"
              className="rounded-full border border-cream/15 p-2 text-cream/70 transition hover:border-rose/60 hover:text-rose"
            >
              <X size={16} />
            </button>
          </div>

          {step !== "done" && (
            <ol className="mt-4 flex items-center gap-2" aria-label="Booking progress">
              {STEPS.map((s, i) => {
                const active = s.key === step;
                const done = i < stepIndex;
                return (
                  <li key={s.key} className="flex flex-1 items-center gap-2">
                    <button
                      onClick={() => {
                        // Back-navigation is always safe; forward only to completed steps
                        if (done || active) setStep(s.key);
                      }}
                      disabled={!done && !active}
                      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs transition ${
                        active
                          ? "border-gold bg-gold text-night"
                          : done
                            ? "border-gold/60 text-gold"
                            : "border-cream/20 text-cream/40"
                      }`}
                      aria-current={active ? "step" : undefined}
                    >
                      {done ? <Check size={13} /> : i + 1}
                    </button>
                    <span
                      className={`hidden text-xs sm:block ${active ? "text-cream" : "text-muted"}`}
                    >
                      {s.label}
                    </span>
                    {i < STEPS.length - 1 && <span className="h-px flex-1 bg-cream/15" />}
                  </li>
                );
              })}
            </ol>
          )}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-7">
          {/* honeypot — invisible to humans, tempting to bots */}
          <div className="absolute -left-[9999px]" aria-hidden="true">
            <label>
              Leave this field empty
              <input
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </label>
          </div>

          {step === "slot" && (
            <div className="space-y-5">
              <div>
                <label className="label" htmlFor="booking-date">
                  <CalendarDays size={13} className="mr-1 inline" /> Choose a date
                </label>
                <div className="flex gap-2 overflow-x-auto pb-2" id="booking-date">
                  {days.map((d) => {
                    const isBlocked = blocked.some((b) => b.date === d);
                    const active = d === date;
                    return (
                      <button
                        key={d}
                        disabled={isBlocked}
                        onClick={() => setDate(d)}
                        className={`min-w-[76px] shrink-0 rounded-xl border px-3 py-2 text-center transition ${
                          isBlocked
                            ? "cursor-not-allowed border-cream/10 text-cream/30 line-through"
                            : active
                              ? "border-gold bg-gold/15 text-gold"
                              : "border-cream/15 text-cream/80 hover:border-gold/50"
                        }`}
                      >
                        <span className="block text-[10px] uppercase tracking-wider">
                          {d === today() ? "Today" : fmtDate(d).split(",")[0]}
                        </span>
                        <span className="block text-sm font-medium">{fmtDate(d).split(", ")[1]}</span>
                      </button>
                    );
                  })}
                </div>
                {isBlockedDay && (
                  <p className="mt-2 text-sm text-rose">
                    Bookings are closed for this date — please pick another.
                  </p>
                )}
              </div>

              <div>
                <span className="label">Available slots · {dateLabel}</span>
                {slotsLoading ? (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {[0, 1, 2].map((i) => (
                      <div key={i} className="h-24 animate-pulse rounded-xl bg-cream/5" />
                    ))}
                  </div>
                ) : slots.length === 0 ? (
                  <p className="rounded-xl border border-cream/10 bg-surface/50 p-4 text-sm text-muted">
                    No slots for this date yet — try another day or call us to request one.
                  </p>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {slots.map((s) => {
                      const unavailable = s.is_booked || !s.is_active;
                      const active = slot?.id === s.id;
                      return (
                        <button
                          key={s.id}
                          disabled={unavailable}
                          onClick={() => setSlot(s)}
                          className={`rounded-xl border p-3 text-left transition ${
                            unavailable
                              ? "cursor-not-allowed border-cream/10 bg-cream/5 text-cream/35"
                              : active
                                ? "border-gold bg-gold/10 shadow-[0_0_0_1px_var(--color-gold)]"
                                : "border-cream/15 hover:border-gold/60"
                          }`}
                        >
                          <span className="block text-sm font-semibold text-cream">
                            {fmtTime(s.start_time)}
                          </span>
                          <span className="block text-xs text-muted">
                            till {fmtTime(s.end_time)}
                          </span>
                          <span className="mt-2 flex items-center justify-between">
                            {showSlotPrices ? (
                              <span className="text-xs text-gold">{inr(s.base_price)}</span>
                            ) : (
                              <span className="text-[11px] font-semibold text-gold">Special Offer</span>
                            )}
                            <span
                              className={`text-[10px] uppercase tracking-wider ${
                                unavailable ? "text-rose" : "text-emerald-400"
                              }`}
                            >
                              {unavailable ? "Booked" : "Available"}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === "details" && (
            <div className="space-y-4">
              <div>
                <label className="label" htmlFor="bk-name">
                  Full name *
                </label>
                <input
                  id="bk-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Your name"
                  autoComplete="name"
                />
                {detailsErrors.name && <p className="mt-1 text-xs text-rose">{detailsErrors.name}</p>}
              </div>
              <div>
                <label className="label" htmlFor="bk-email">
                  Email *
                </label>
                <input
                  id="bk-email"
                  type="email"
                  className="input"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  autoComplete="email"
                />
                {detailsErrors.email && (
                  <p className="mt-1 text-xs text-rose">{detailsErrors.email}</p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="bk-phone">
                  Mobile number *
                </label>
                <div className="flex items-center gap-2">
                  <span className="rounded-xl border border-cream/15 bg-surface px-3 py-3 text-sm text-muted">
                    +91
                  </span>
                  <input
                    id="bk-phone"
                    inputMode="numeric"
                    className="input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/[^\d\s+]/g, ""))}
                    onBlur={() => {
                      const n = normalizePhone(phone);
                      if (n) setPhone(n);
                    }}
                    placeholder="98765 43210"
                    autoComplete="tel"
                  />
                </div>
                {detailsErrors.phone && (
                  <p className="mt-1 text-xs text-rose">{detailsErrors.phone}</p>
                )}
              </div>
              <p className="flex items-start gap-2 text-xs text-muted">
                <ShieldCheck size={14} className="mt-0.5 shrink-0 text-gold" />
                We only use these details to confirm your booking — never for spam.
              </p>
            </div>
          )}

          {step === "addons" && (
            <div className="space-y-3">
              {addons.length === 0 && (
                <p className="rounded-xl border border-cream/10 bg-surface/50 p-4 text-sm text-muted">
                  No add-ons available right now.
                </p>
              )}
              {addons.map((a) => {
                const on = selectedAddons.includes(a.id);
                return (
                  <button
                    key={a.id}
                    onClick={() =>
                      setSelectedAddons((cur) =>
                        on ? cur.filter((id) => id !== a.id) : [...cur, a.id]
                      )
                    }
                    className={`flex w-full items-start gap-3 rounded-xl border p-4 text-left transition ${
                      on ? "border-gold bg-gold/10" : "border-cream/15 hover:border-gold/50"
                    }`}
                    aria-pressed={on}
                  >
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                        on ? "border-gold bg-gold text-night" : "border-cream/30"
                      }`}
                    >
                      {on && <Check size={13} />}
                    </span>
                    {a.image_url && (
                      <img
                        src={a.image_url}
                        alt=""
                        loading="lazy"
                        className="h-14 w-14 rounded-lg object-cover"
                      />
                    )}
                    <span className="flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-medium text-cream">{a.name}</span>
                        {showAddonPrices ? (
                          <span className="text-sm text-gold">{inr(a.price)}</span>
                        ) : (
                          <span className="text-[11px] font-medium text-gold/80">Available</span>
                        )}
                      </span>
                      {a.description && (
                        <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                          {a.description}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
              <p className="text-xs text-muted">Add-ons are optional — tap Next to continue.</p>
            </div>
          )}

          {step === "review" && slot && (
            <div className="space-y-4">
              <div className="card p-4 text-sm">
                <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                  Your booking
                </h3>
                <dl className="space-y-2">
                  <Row label="Date" value={fmtDate(slot.date)} />
                  <Row label="Time" value={`${fmtTime(slot.start_time)} – ${fmtTime(slot.end_time)}`} />
                  {slot.label && <Row label="Slot" value={slot.label} />}
                  <Row label="Name" value={name.trim()} />
                  <Row label="Email" value={email.trim()} />
                  <Row label="Phone" value={`+91 ${normalizePhone(phone) ?? phone}`} />
                </dl>
              </div>

              {showSlotPrices ? (
                <div className="card p-4 text-sm">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
                    Summary &amp; Pricing
                  </h3>
                  {chosenAddons.length === 0 ? (
                    <p className="text-xs text-muted">No add-ons selected.</p>
                  ) : (
                    <dl className="space-y-2">
                      {chosenAddons.map((a) => (
                        <Row
                          key={a.id}
                          label={a.name}
                          value={showAddonPrices ? inr(a.price) : "Included"}
                        />
                      ))}
                    </dl>
                  )}
                  <div className="mt-3 flex items-center justify-between border-t border-cream/10 pt-3">
                    <span className="text-cream/80">Slot</span>
                    <span className="text-cream">{inr(Number(slot.base_price))}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between font-semibold">
                    <span>Total</span>
                    <span className="text-gold">{inr(total)}</span>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-gold/40 bg-gold/10 p-4">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold text-night">
                      <Sparkles size={18} />
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-semibold text-cream">Special Price for You</h4>
                      <p className="mt-1 text-xs leading-relaxed text-cream/90">
                        Confirm your booking and call us to know the special price for you!
                      </p>
                      {chosenAddons.length > 0 && (
                        <p className="mt-2 text-[11px] text-muted">
                          Selected add-ons: {chosenAddons.map((a) => a.name).join(", ")}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap gap-2">
                        <a
                          href={telLink(call)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-gold/50 bg-night-soft/90 px-3 py-1.5 text-xs font-semibold text-gold transition hover:border-gold hover:bg-gold/20"
                        >
                          <Phone size={13} /> Call {call}
                        </a>
                        <a
                          href={waLink(
                            whatsapp,
                            `Hi Dreamlight! I am booking the slot for ${fmtDate(slot.date)} (${fmtTime(slot.start_time)} – ${fmtTime(slot.end_time)}). What is the special price for me?`
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/50 bg-night-soft/90 px-3 py-1.5 text-xs font-semibold text-emerald-400 transition hover:border-emerald-400 hover:bg-emerald-500/20"
                        >
                          <MessageCircle size={13} /> WhatsApp
                        </a>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              <p className="text-xs leading-relaxed text-muted">
                By confirming you agree to our{" "}
                <a href="/terms" target="_blank" className="underline decoration-gold/60">
                  cancellation policy
                </a>{" "}
                and terms. We&apos;ll send your confirmation on WhatsApp.
              </p>

              {RAZORPAY_ENABLED && showSlotPrices && (
                <p className="rounded-xl border border-gold/30 bg-gold/10 p-3 text-xs text-gold">
                  Online advance payment (Razorpay) is enabled — add your RAZORPAY_KEY_ID to activate
                  checkout. Until then, pay at the venue or on WhatsApp.
                </p>
              )}

              {formError && <p className="text-sm text-rose">{formError}</p>}
            </div>
          )}

          {step === "done" && receipt && (
            <div className="space-y-5 text-center">
              <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-gold/50 bg-gold/10 text-gold">
                <Sparkles size={26} />
              </span>
              <div>
                <h3 className="font-display text-3xl text-cream">Booking Initiated!</h3>
                <p className="mt-1 text-sm text-muted">
                  Booking ID: <span className="text-gold font-mono">{receipt.id.slice(0, 8).toUpperCase()}</span>
                </p>
                <p className="mt-2 text-xs text-emerald-400 font-medium">
                  ✓ We&apos;ve redirected you to WhatsApp with your booking details.
                </p>
              </div>

              <div className="card mx-auto max-w-md space-y-2 p-4 text-left text-sm">
                <Row label="Date" value={fmtDate(receipt.slot.date)} />
                <Row
                  label="Time"
                  value={`${fmtTime(receipt.slot.start)} – ${fmtTime(receipt.slot.end)}`}
                />
                <Row label="Name" value={receipt.name} />
                <Row label="Phone" value={`+91 ${receipt.phone}`} />
                {receipt.addons.map((a) => (
                  <Row
                    key={a.name}
                    label={a.name}
                    value={showAddonPrices ? inr(a.price) : "Included"}
                  />
                ))}
                {showSlotPrices ? (
                  <div className="flex items-center justify-between border-t border-cream/10 pt-2 font-semibold">
                    <span>Total</span>
                    <span className="text-gold">{inr(receipt.total)}</span>
                  </div>
                ) : (
                  <div className="flex items-center justify-between border-t border-cream/10 pt-2 font-semibold text-xs">
                    <span className="text-muted">Pricing</span>
                    <span className="text-gold">Special Price on Call</span>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2.5 mx-auto max-w-md">
                <a
                  href={waLink(whatsapp, waMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-gold w-full"
                >
                  Open WhatsApp Again
                </a>
                <button onClick={closeBooking} className="btn-outline w-full">
                  Close &amp; Browse Site
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer: navigation + always-visible TOTAL bar */}
        {step !== "done" ? (
          <div className="border-t border-cream/10 bg-night px-5 py-4 sm:px-7">
            <div className="flex items-center justify-between gap-4">
              <button
                onClick={() => {
                  setFormError("");
                  setStep((s) =>
                    s === "slot"
                      ? "slot"
                      : s === "details"
                        ? "slot"
                        : s === "addons"
                          ? "details"
                          : "addons"
                  );
                }}
                disabled={step === "slot" || submitting}
                className="btn-outline !px-4 !py-2.5"
              >
                <ArrowLeft size={15} /> Back
              </button>

              <div className="text-right">
                <span className="block text-[10px] uppercase tracking-[0.2em] text-muted">
                  {showSlotPrices ? "Total amount" : "Pricing"}
                </span>
                {showSlotPrices ? (
                  <span className="font-display text-2xl leading-none text-gold">{inr(total)}</span>
                ) : (
                  <span className="text-xs font-semibold text-gold sm:text-sm">Special on Call</span>
                )}
              </div>

              {step === "review" ? (
                <button onClick={submit} disabled={submitting} className="btn-gold !px-5 !py-2.5">
                  {submitting ? (
                    <>
                      <Loader2 size={15} className="animate-spin" /> Booking…
                    </>
                  ) : (
                    <>
                      Confirm booking <ArrowRight size={15} />
                    </>
                  )}
                </button>
              ) : (
                <button
                  onClick={() => {
                    setFormError("");
                    if (step === "slot") {
                      if (!slot) {
                        push("Please select a slot first.", "info");
                        return;
                      }
                      setStep("details");
                    } else if (step === "details") {
                      if (validateDetails()) setStep("addons");
                    } else if (step === "addons") {
                      setStep("review");
                    }
                  }}
                  disabled={submitting}
                  className="btn-gold !px-5 !py-2.5"
                >
                  Next <ArrowRight size={15} />
                </button>
              )}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right text-cream">{value}</dd>
    </div>
  );
}
