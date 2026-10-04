import { useCallback, useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2, X } from "lucide-react";
import { api } from "../lib/data";
import type { GalleryImage } from "../lib/types";

export default function GalleryPage() {
  const [images, setImages] = useState<GalleryImage[] | null>(null);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    api
      .getAllGallery()
      .then(setImages)
      .catch(() => setImages([]));
  }, []);

  const close = useCallback(() => setActive(null), []);
  const prev = useCallback(
    () => setActive((i) => (i === null || !images ? i : (i - 1 + images.length) % images.length)),
    [images]
  );
  const next = useCallback(
    () => setActive((i) => (i === null || !images ? i : (i + 1) % images.length)),
    [images]
  );

  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") prev();
      if (e.key === "ArrowRight") next();
    };
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [active, close, prev, next]);

  return (
    <div className="mx-auto min-h-screen max-w-7xl px-4 pb-24 pt-32 sm:px-8">
      <p className="text-[11px] uppercase tracking-[0.3em] text-gold">Gallery</p>
      <h1 className="mt-3 font-display text-5xl text-cream">
        Every celebration, <em className="text-gold italic">framed</em>
      </h1>
      <p className="mt-3 max-w-lg text-sm text-muted">
        Real setups from real parties — birthdays, anniversaries and nights that deserved a big
        screen.
      </p>

      {images === null ? (
        <div className="mt-12 flex items-center justify-center gap-3 text-muted">
          <Loader2 size={18} className="animate-spin text-gold" /> Loading gallery…
        </div>
      ) : images.length === 0 ? (
        <div className="card mt-12 p-10 text-center text-sm text-muted">
          No photos yet — the owner can upload them from the admin dashboard.
        </div>
      ) : (
        <div className="mt-10 columns-1 gap-4 sm:columns-2 lg:columns-3 [&>*]:mb-4">
          {images.map((img, i) => (
            <button
              key={img.id}
              onClick={() => setActive(i)}
              className="group relative block w-full overflow-hidden rounded-2xl border border-cream/10 text-left"
              aria-label={`View image ${i + 1}`}
            >
              <img
                src={img.image_url}
                alt={img.caption ?? `Dreamlight gallery photo ${i + 1}`}
                loading="lazy"
                className="w-full transition duration-500 group-hover:scale-[1.03]"
              />
              {img.caption && (
                <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-night/90 to-transparent p-3 text-xs text-cream opacity-0 transition group-hover:opacity-100">
                  {img.caption}
                </span>
              )}
            </button>
          ))}
        </div>
      )}

      {/* Lightbox */}
      {active !== null && images && images[active] && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-night/95 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Image viewer"
          onClick={close}
        >
          <button
            onClick={close}
            aria-label="Close"
            className="absolute right-4 top-4 rounded-full border border-cream/20 p-2 text-cream transition hover:border-rose hover:text-rose"
          >
            <X size={18} />
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              prev();
            }}
            aria-label="Previous image"
            className="absolute left-3 rounded-full border border-cream/20 bg-night/70 p-3 text-cream transition hover:border-gold hover:text-gold sm:left-8"
          >
            <ChevronLeft size={20} />
          </button>
          <figure onClick={(e) => e.stopPropagation()} className="max-h-full max-w-4xl">
            <img
              src={images[active].image_url}
              alt={images[active].caption ?? `Gallery photo ${active + 1}`}
              className="max-h-[78vh] w-auto rounded-xl object-contain"
            />
            <figcaption className="mt-3 text-center text-sm text-muted">
              {images[active].caption ?? `Photo ${active + 1} of ${images.length}`}
            </figcaption>
          </figure>
          <button
            onClick={(e) => {
              e.stopPropagation();
              next();
            }}
            aria-label="Next image"
            className="absolute right-3 rounded-full border border-cream/20 bg-night/70 p-3 text-cream transition hover:border-gold hover:text-gold sm:right-8"
          >
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
