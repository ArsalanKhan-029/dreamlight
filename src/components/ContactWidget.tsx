import { Instagram, MapPin, MessageCircle } from "lucide-react";
import { useContact } from "../context/SettingsContext";
import { waLink } from "../lib/format";

/**
 * Always-visible contact stack, bottom-right on every page.
 * Kept to the right edge; the floating video defaults to its left so they
 * never overlap, and both collapse into a neat row/pill on mobile.
 */
export default function ContactWidget() {
  const { whatsapp, instagram, maps } = useContact();

  const items = [
    {
      key: "wa",
      label: "WhatsApp us",
      href: waLink(whatsapp),
      icon: <MessageCircle size={18} />,
      color: "hover:border-emerald-400/60 hover:text-emerald-300",
    },
    {
      key: "ig",
      label: "Instagram",
      href: instagram,
      icon: <Instagram size={18} />,
      color: "hover:border-rose/70 hover:text-rose",
    },
    {
      key: "map",
      label: "Find us",
      href: maps,
      icon: <MapPin size={18} />,
      color: "hover:border-gold/70 hover:text-gold",
    },
  ];

  return (
    <div
      className="fixed bottom-4 right-3 z-40 flex flex-row gap-2 sm:flex-col"
      aria-label="Contact shortcuts"
    >
      {items.map((it) => (
        <a
          key={it.key}
          href={it.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={it.label}
          className={`group relative flex h-11 w-11 items-center justify-center rounded-full border border-cream/20 bg-surface/95 text-cream shadow-lg backdrop-blur transition ${it.color}`}
        >
          {it.icon}
          <span className="pointer-events-none absolute right-full mr-2 hidden whitespace-nowrap rounded-lg border border-cream/15 bg-surface px-2.5 py-1 text-xs text-cream opacity-0 shadow-lg transition group-hover:opacity-100 sm:block">
            {it.label}
          </span>
        </a>
      ))}
    </div>
  );
}
