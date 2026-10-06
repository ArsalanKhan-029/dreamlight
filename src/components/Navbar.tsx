import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Download, Phone, Sparkles } from "lucide-react";
import { useBooking } from "../context/BookingContext";
import { useContact } from "../context/SettingsContext";
import { telLink } from "../lib/format";

export default function Navbar() {
  const { openBooking } = useBooking();
  const { call } = useContact();
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => setMenuOpen(false), [pathname]);

  const triggerInstall = () => {
    window.dispatchEvent(new CustomEvent("open-install-pwa"));
    setMenuOpen(false);
  };

  const linkClass =
    "text-xs font-medium uppercase tracking-[0.14em] text-cream/70 transition hover:text-gold";

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition ${
        scrolled ? "border-b border-cream/10 bg-night/90 backdrop-blur-md" : "bg-gradient-to-b from-night/80 to-transparent"
      }`}
    >
      <nav
        aria-label="Main navigation"
        className="mx-auto flex max-w-7xl items-center justify-between px-4 py-4 sm:px-8"
      >
        <Link to="/" className="flex items-center gap-3" aria-label="Dreamlight home">
          <span className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/60 text-gold">
            <Sparkles size={16} />
          </span>
          <span className="leading-none">
            <span className="block font-display text-xl tracking-wide text-cream">Dreamlight</span>
            <span className="block text-[9px] uppercase tracking-[0.3em] text-gold/80">
              Private Theatre
            </span>
          </span>
        </Link>

        <div className="hidden items-center gap-8 md:flex">
          <Link to="/" className={linkClass}>
            Home
          </Link>
          <Link to="/gallery" className={linkClass}>
            Gallery
          </Link>
          <Link to="/#contact" className={linkClass}>
            Contact
          </Link>
          <button
            onClick={triggerInstall}
            className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-gold/90 transition hover:text-gold"
            title="Install Dreamlight as an app"
          >
            <Download size={13} /> Install App
          </button>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          <a href={telLink(call)} className="btn-outline !px-5 !py-2.5 text-xs">
            <Phone size={14} /> Call to Book
          </a>
          <button onClick={openBooking} className="btn-gold !px-5 !py-2.5 text-xs">
            Book Your Slot
          </button>
        </div>

        <button
          className="flex h-10 w-10 items-center justify-center rounded-full border border-cream/20 text-cream md:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((v) => !v)}
        >
          <span className="relative block h-3 w-5">
            <span
              className={`absolute left-0 h-px w-5 bg-cream transition ${menuOpen ? "top-1.5 rotate-45" : "top-0"}`}
            />
            <span
              className={`absolute left-0 h-px w-5 bg-cream transition ${menuOpen ? "top-1.5 -rotate-45" : "top-3"}`}
            />
          </span>
        </button>
      </nav>

      {menuOpen && (
        <div className="border-t border-cream/10 bg-night/95 px-4 py-5 backdrop-blur-md md:hidden">
          <div className="flex flex-col gap-4">
            <Link to="/" className={linkClass}>
              Home
            </Link>
            <Link to="/gallery" className={linkClass}>
              Gallery
            </Link>
            <Link to="/#contact" className={linkClass}>
              Contact
            </Link>
            <div className="mt-2 flex flex-col gap-3">
              <button onClick={openBooking} className="btn-gold w-full">
                Book Your Slot
              </button>
              <a href={telLink(call)} className="btn-outline w-full">
                <Phone size={14} /> Call to Book
              </a>
              <button
                onClick={triggerInstall}
                className="flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-2.5 text-xs font-semibold text-gold transition hover:bg-gold/20"
              >
                <Download size={14} /> Install Dreamlight App
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
