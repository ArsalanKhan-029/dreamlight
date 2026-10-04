import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Cake,
  ChevronDown,
  Clock,
  Film,
  Palette,
  Users,
} from "lucide-react";
import { useBooking } from "../context/BookingContext";
import { api } from "../lib/data";
import type { GalleryImage } from "../lib/types";
import GalleryPreview from "../components/GalleryPreview";

const STEPS = [
  {
    n: "01",
    title: "Pick your slot",
    body: "Choose a date and a 3-hour slot — see live availability, so what you see is what you get.",
    icon: Clock,
  },
  {
    n: "02",
    title: "Enter your details",
    body: "Name, email and mobile — just enough for us to hold your theatre and reach you.",
    icon: Film,
  },
  {
    n: "03",
    title: "Choose add-ons",
    body: "Decorations, cake and fog effects to make the room feel like your celebration.",
    icon: Palette,
  },
];

const RULES = [
  { icon: Users, title: "8 premium seats", body: "Recliner sofa seating for your whole group." },
  { icon: Clock, title: "3-hour slots", body: "Matinee to late night — pick the time that suits you." },
  { icon: Cake, title: "Celebrations welcome", body: "Cake cutting, decorations and photos are allowed." },
  { icon: Film, title: "Your screen", body: "4K projection, Dolby Atmos sound and your OTT accounts." },
];

const TESTIMONIALS = [
  {
    quote: "We booked it for my daughter's birthday — the decoration setup and fog entry made her feel like a star.",
    name: "Ananya R.",
    occasion: "Birthday celebration",
  },
  {
    quote: "Eight of us watched the match on a 120-inch screen with proper stadium sound. Better than any theatre.",
    name: "Karthik S.",
    occasion: "Match night",
  },
  {
    quote: "The team handled everything from cake to photos. All we had to do was show up and celebrate.",
    name: "Fatima M.",
    occasion: "Anniversary",
  },
];

const FAQS = [
  {
    q: "How many people can fit in the theatre?",
    a: "Our private theatre seats 8 comfortably on premium sofa recliners — perfect for family and friend groups.",
  },
  {
    q: "How long is each slot?",
    a: "Every booking is a 3-hour experience. Arrive a few minutes early so you get the full time.",
  },
  {
    q: "Can I bring my own cake and decorations?",
    a: "Yes! Cake cutting and decorations are part of the experience. You can also add cake, decorations and fog effects while booking.",
  },
  {
    q: "Can I play PS5 or stream sports?",
    a: "Absolutely — PS5 gaming, live sports and all major OTTs are available. Mention it while booking so we keep it ready.",
  },
  {
    q: "What if I need to cancel?",
    a: "Cancel at least 24 hours before your slot for a full refund. See our cancellation policy for details.",
  },
];

function Hero() {
  const { openBooking } = useBooking();
  const [hero, setHero] = useState<string | null>(null);

  useEffect(() => {
    api
      .getHeroUrl()
      .then(setHero)
      .catch(() => setHero(null));
  }, []);

  const bg = hero || "/gallery/gallery-gold.png";

  return (
    <section className="relative flex min-h-[92vh] items-end overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center"
        style={{ backgroundImage: `url(${bg})` }}
        aria-hidden="true"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-night via-night/70 to-night/40" />
      <div className="relative mx-auto w-full max-w-7xl px-4 pb-24 pt-36 sm:px-8">
        <p className="flex items-center gap-3 text-[11px] uppercase tracking-[0.3em] text-gold">
          <span className="inline-block h-1.5 w-1.5 rounded-full bg-rose" />
          Hyderabad&apos;s private theatre
        </p>
        <h1 className="mt-6 max-w-3xl font-display text-6xl leading-[0.9] text-cream sm:text-7xl lg:text-8xl">
          Make an occasion
          <br />
          <em className="text-gold italic">of it.</em>
        </h1>
        <p className="mt-6 max-w-lg text-base leading-relaxed text-cream/80 sm:text-lg">
          Cinema, gaming, birthdays and celebrations — a premium private theatre for the moments
          that deserve more than a screen.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <button onClick={openBooking} className="btn-gold">
            Book Your Slot <ArrowRight size={16} />
          </button>
          <Link to="/gallery" className="btn-outline">
            See the gallery
          </Link>
        </div>
      </div>
    </section>
  );
}

function HowItWorks() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8" id="how-it-works">
      <p className="text-[11px] uppercase tracking-[0.3em] text-gold">How it works</p>
      <h2 className="mt-3 max-w-2xl font-display text-4xl leading-tight text-cream sm:text-5xl">
        Three steps to your <em className="text-gold italic">own theatre</em>
      </h2>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {STEPS.map((s) => (
          <article key={s.n} className="card relative p-6">
            <span className="absolute right-6 top-5 font-display text-4xl text-cream/10">{s.n}</span>
            <s.icon size={22} className="text-gold" />
            <h3 className="mt-4 text-xl text-cream">{s.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

function RulesSection() {
  return (
    <section className="border-y border-cream/10 bg-night-soft">
      <div className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-gold">Good to know</p>
            <h2 className="mt-3 font-display text-4xl leading-tight text-cream sm:text-5xl">
              The room, <em className="text-gold italic">the rules</em>
            </h2>
            <p className="mt-4 max-w-md text-sm leading-relaxed text-muted">
              Simple guidelines so every celebration stays smooth: arrive on time, keep the room
              tidy for the next guests, and ask us for anything you need.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {RULES.map((r) => (
              <div key={r.title} className="card p-5">
                <r.icon size={20} className="text-gold" />
                <h3 className="mt-3 text-base font-medium text-cream">{r.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-muted">{r.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

function Testimonials() {
  return (
    <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
      <p className="text-[11px] uppercase tracking-[0.3em] text-gold">Testimonials</p>
      <h2 className="mt-3 font-display text-4xl text-cream sm:text-5xl">
        Nights people <em className="text-gold italic">still talk about</em>
      </h2>
      <div className="mt-10 grid gap-6 md:grid-cols-3">
        {TESTIMONIALS.map((t) => (
          <figure key={t.name} className="card flex flex-col p-6">
            <blockquote className="font-display text-xl leading-snug text-cream/90">
              “{t.quote}”
            </blockquote>
            <figcaption className="mt-4 text-xs uppercase tracking-[0.2em] text-gold">
              {t.name} <span className="text-muted">· {t.occasion}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

function FaqSection() {
  return (
    <section className="mx-auto max-w-3xl px-4 py-20 sm:px-8">
      <p className="text-center text-[11px] uppercase tracking-[0.3em] text-gold">FAQ</p>
      <h2 className="mt-3 text-center font-display text-4xl text-cream sm:text-5xl">
        Questions, answered
      </h2>
      <div className="mt-10 divide-y divide-cream/10 border-y border-cream/10">
        {FAQS.map((f) => (
          <details key={f.q} className="group py-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-base text-cream">
              {f.q}
              <ChevronDown
                size={17}
                className="shrink-0 text-gold transition group-open:rotate-180"
              />
            </summary>
            <p className="mt-3 text-sm leading-relaxed text-muted">{f.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export default function Home() {
  const { openBooking } = useBooking();
  const [featured, setFeatured] = useState<GalleryImage[] | null>(null);

  useEffect(() => {
    api
      .getFeaturedGallery()
      .then(setFeatured)
      .catch(() => setFeatured([]));
  }, []);

  return (
    <>
      <Hero />
      <HowItWorks />

      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-[11px] uppercase tracking-[0.3em] text-gold">Celebrations</p>
            <h2 className="mt-3 font-display text-4xl text-cream sm:text-5xl">
              See the gallery <em className="text-gold italic">in action</em>
            </h2>
          </div>
          <Link to="/gallery" className="btn-outline">
            View Full Gallery <ArrowRight size={15} />
          </Link>
        </div>
        <GalleryPreview images={featured} />
        <div className="mt-8 text-center md:hidden">
          <Link to="/gallery" className="btn-outline w-full">
            View Full Gallery <ArrowRight size={15} />
          </Link>
        </div>
      </section>

      <RulesSection />
      <Testimonials />
      <FaqSection />

      {/* Final CTA */}
      <section className="border-t border-cream/10 bg-gradient-to-b from-night-soft to-night">
        <div className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-8">
          <h2 className="font-display text-4xl leading-tight text-cream sm:text-5xl">
            Your next great memory <em className="text-gold italic">starts here</em>
          </h2>
          <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-muted">
            Pick a slot in under a minute — add decorations and cake, and we&apos;ll have the room
            ready for you.
          </p>
          <button onClick={openBooking} className="btn-gold mt-8">
            Book Your Slot <ArrowRight size={16} />
          </button>
        </div>
      </section>
    </>
  );
}
