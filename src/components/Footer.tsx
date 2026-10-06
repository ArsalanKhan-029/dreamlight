import { Link } from "react-router-dom";
import { Code2, MapPin, MessageCircle, Phone, Sparkles } from "lucide-react";
import { useContact } from "../context/SettingsContext";
import { telLink, waLink } from "../lib/format";

export default function Footer() {
  const { call, maps, whatsapp } = useContact();
  const year = new Date().getFullYear();

  const khanDevOpsWa =
    "https://wa.me/919949123020?text=Hi%20Khan%20Dev%20Ops%2C%20I%20am%20interested%20in%20a%20personalized%20website";

  return (
    <footer id="contact" className="border-t border-cream/10 bg-night-soft">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-8 md:grid-cols-4">
        {/* Brand */}
        <div className="md:col-span-1">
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

        {/* Explore */}
        <div className="text-sm">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-gold">Explore</h3>
          <ul className="space-y-2.5 text-cream/70">
            <li>
              <Link to="/" className="hover:text-gold transition">
                Home
              </Link>
            </li>
            <li>
              <Link to="/gallery" className="hover:text-gold transition">
                Gallery
              </Link>
            </li>
            <li>
              <Link to="/terms" className="hover:text-gold transition">
                Cancellation &amp; Terms
              </Link>
            </li>
            <li>
              <Link to="/privacy" className="hover:text-gold transition">
                Privacy Policy
              </Link>
            </li>
            <li>
              <button
                onClick={() => window.dispatchEvent(new CustomEvent("open-install-pwa"))}
                className="hover:text-gold transition text-left text-gold/90 font-medium"
              >
                📲 Install App
              </button>
            </li>
          </ul>
        </div>

        {/* Book & Contact */}
        <div className="text-sm">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-gold">Contact &amp; Location</h3>
          <ul className="space-y-3 text-cream/70">
            <li>
              <a href={telLink(call)} className="flex items-center gap-2 hover:text-gold transition">
                <Phone size={14} className="text-gold shrink-0" />
                <span>{call}</span>
              </a>
            </li>
            <li>
              <a
                href={waLink(whatsapp)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 hover:text-gold transition"
              >
                <MessageCircle size={14} className="text-emerald-400 shrink-0" />
                <span>WhatsApp Us</span>
              </a>
            </li>
            <li>
              <a
                href={maps}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex items-start gap-2 text-cream/80 hover:text-gold transition"
                title="Click to view on Google Maps"
              >
                <MapPin size={15} className="text-gold shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                <span>
                  <span className="font-medium text-cream group-hover:text-gold block">
                    Kapila Nagar, Hydershakote
                  </span>
                  <span className="text-xs text-muted block">near Sun City, Hyderabad 500091</span>
                  <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-gold underline underline-offset-2">
                    Open in Google Maps →
                  </span>
                </span>
              </a>
            </li>
          </ul>
        </div>

        {/* Personalized Websites Contact (Khan Dev Ops) */}
        <div className="text-sm">
          <h3 className="mb-4 text-xs font-semibold uppercase tracking-[0.2em] text-gold">
            Web Development
          </h3>
          <div className="rounded-2xl border border-gold/20 bg-surface/60 p-4 backdrop-blur-xs">
            <div className="flex items-center gap-2 text-cream font-medium">
              <Code2 size={16} className="text-gold" />
              <span>Khan Dev Ops</span>
            </div>
            <p className="mt-1.5 text-xs text-muted leading-relaxed">
              Contact for your personalized websites, custom software, &amp; high-performance web apps.
            </p>
            <a
              href={khanDevOpsWa}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center justify-center gap-2 w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 hover:border-emerald-400 transition"
              title="Chat with Khan Dev Ops on WhatsApp"
            >
              <MessageCircle size={14} className="text-emerald-400" />
              <span>WhatsApp: +91 9949123020</span>
            </a>
          </div>
        </div>
      </div>

      {/* Bottom Bar with Developer Credits */}
      <div className="border-t border-cream/10 px-4 py-5 sm:px-8">
        <div className="mx-auto max-w-7xl flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left text-[11px] uppercase tracking-[0.15em] text-muted">
          <span>© {year} Dreamlight Private Theatre · Made for celebrations</span>
          <a
            href={khanDevOpsWa}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 font-medium text-gold hover:text-cream transition normal-case tracking-normal text-xs rounded-full border border-gold/30 bg-gold/5 px-3 py-1 hover:border-gold"
            title="Contact Khan Dev Ops for custom personalized websites"
          >
            <span>Developed by <strong className="font-semibold text-gold">Khan Dev Ops</strong> — Contact for personalized websites</span>
            <MessageCircle size={13} className="text-emerald-400" />
          </a>
        </div>
      </div>
    </footer>
  );
}
