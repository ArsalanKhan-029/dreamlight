function PageShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 pb-24 pt-32 sm:px-8">
      <p className="text-[11px] uppercase tracking-[0.3em] text-gold">Legal</p>
      <h1 className="mt-3 font-display text-4xl text-cream sm:text-5xl">{title}</h1>
      <div className="mt-8 space-y-5 text-sm leading-relaxed text-muted">{children}</div>
    </div>
  );
}

export function TermsPage() {
  return (
    <PageShell title="Cancellation policy & terms">
      <h2 className="pt-4 text-lg text-cream">Cancellation &amp; rescheduling</h2>
      <p>
        Cancel or reschedule at least <strong className="text-cream">24 hours before</strong> your
        slot and we&apos;ll move your booking or refund you in full. Cancellations within 24 hours
        of the slot are non-refundable, but we&apos;ll do our best to reschedule you to another
        available slot on request.
      </p>
      <p>
        Rescheduling is free once per booking, subject to availability. Please arrive 10 minutes
        before your slot starts — the slot time cannot be extended beyond the 3-hour experience.
      </p>

      <h2 className="pt-4 text-lg text-cream">House rules</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>Maximum 8 guests per slot.</li>
        <li>Cake cutting and light decorations are welcome; no open flames or confetti cannons.</li>
        <li>Food and beverages are allowed — please keep the room tidy for the next guests.</li>
        <li>Damage to equipment or furnishings may be charged at repair/replacement cost.</li>
      </ul>

      <h2 className="pt-4 text-lg text-cream">Terms of use</h2>
      <p>
        Bookings are confirmed after our team approves them on WhatsApp. Slot prices are listed at
        the time of booking and add-on prices are locked once a booking is created. We reserve the
        right to cancel a slot in cases of technical failure or force majeure, with a full refund or
        reschedule offered.
      </p>
      <p className="text-xs">Last updated: October 2026</p>
    </PageShell>
  );
}

export function PrivacyPage() {
  return (
    <PageShell title="Privacy policy">
      <p>
        We collect only what we need to run your booking: your name, email address, mobile number,
        and the details of the slot and add-ons you choose.
      </p>
      <h2 className="pt-4 text-lg text-cream">What we do with it</h2>
      <ul className="list-disc space-y-2 pl-5">
        <li>Confirm your booking on call, WhatsApp or email.</li>
        <li>Send booking-related updates only (no marketing without your consent).</li>
        <li>Keep basic records for accounting and dispute resolution.</li>
      </ul>
      <h2 className="pt-4 text-lg text-cream">What we never do</h2>
      <p>
        We never sell your data. We only share it with service providers needed to operate this
        site (hosting, database and email delivery), under their standard data processing terms.
      </p>
      <h2 className="pt-4 text-lg text-cream">Your rights</h2>
      <p>
        Want a copy of your data or it deleted? Message us on WhatsApp and we&apos;ll take care of
        it within 7 days.
      </p>
      <p className="text-xs">Last updated: October 2026</p>
    </PageShell>
  );
}
