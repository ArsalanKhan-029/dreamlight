import { Link } from "react-router-dom";
import { Sparkles } from "lucide-react";
import { useContact } from "../context/SettingsContext";
import { telLink } from "../lib/format";

export default function Footer() {
  const { call } = useContact();
  const year = new Date().getFullYear();

  return (
    <footer id="contact" className="border-t border-cream/10 bg-night-soft">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-8 md:grid-cols-3">
        <div>
          <div className="flex items-center gap-3">
            <span className="flex h-9 w-9 items-center justify-center rounded-full border border-gold/60 text-gold">
              <Sparkles size={16} />
            </span>
            <span className="leading-none">
              <span className="block font-display text-xl text-cream">Dreamlight</span>
              <span className="block text-[9px] uppercase tracking-[0.3em] text-gold/80">
                Private Theatre
              </span>
            </span>
          </div>
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-muted">
            A private theatre for the moments that deserve more than a screen. Kapila Nagar,
            Hyderabad.
          </p>
        </div>

        <div className="text-sm">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-gold">Explore</h3>
          <ul className="space-y-2 text-cream/70">
            <li>
              <Link to="/" className="hover:text-gold">
                Home
              </Link>
            </li>
            <li>
              <Link to="/gallery" className="hover:text-gold">
                Gallery
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-gold">
                Cancellation &amp; Terms
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-gold">
                Privacy
              </Link>
            </li>
          </ul>
        </div>

        <div className="text-sm">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-gold">Book</h3>
          <ul className="space-y-2 text-cream/70">
            <li>
              <a href={telLink(call)} className="hover:text-gold">
                {call}
              </a>
            </li>
            <li>Kapila Nagar, Hydershakote,</li>
            <li>near Sun City, Hyderabad 500091</li>
          </ul>
        </div>
      </div>

      <div className="border-t border-cream/10 px-4 py-5 text-center text-[11px] uppercase tracking-[0.2em] text-muted sm:px-8">
        © {year} Dreamlight Private Theatre · Made for celebrations
      </div>
    </footer>
  );
}
