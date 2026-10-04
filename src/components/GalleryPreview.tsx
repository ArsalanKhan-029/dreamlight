import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import type { GalleryImage } from "../lib/types";

/**
 * "See the Gallery in Action" preview grid — only featured images (up to 6),
 * arranged as an asymmetric masonry-style layout. Shows skeletons while loading.
 */
export default function GalleryPreview({ images }: { images: GalleryImage[] | null }) {
  if (images === null) {
    return (
      <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {Array.from({ length: 6 }).map((_, i) => (
          <div
            key={i}
            className={`animate-pulse rounded-xl bg-cream/5 ${i % 3 === 0 ? "sm:col-span-2 sm:row-span-2" : ""}`}
            style={{ minHeight: 160 }}
          />
        ))}
      </div>
    );
  }

  if (images.length === 0) {
    return (
      <div className="card mt-10 p-8 text-center text-sm text-muted">
        Gallery photos are being uploaded — check back soon.{" "}
        <Link to="/gallery" className="text-gold underline">
          Open gallery
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {images.slice(0, 6).map((img, i) => (
        <Link
          key={img.id}
          to="/gallery"
          className={`group relative overflow-hidden rounded-xl border border-cream/10 ${
            i === 0 ? "sm:col-span-2 sm:row-span-2" : ""
          }`}
          style={{ minHeight: 160 }}
        >
          <img
            src={img.image_url}
            alt={img.caption ?? "Dreamlight celebration setup"}
            loading="lazy"
            className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
          />
          <span className="absolute inset-0 bg-gradient-to-t from-night/70 via-transparent to-transparent opacity-0 transition group-hover:opacity-100" />
          {img.caption && (
            <span className="absolute bottom-2 left-3 right-3 translate-y-2 text-xs text-cream opacity-0 transition group-hover:translate-y-0 group-hover:opacity-100">
              {img.caption}
            </span>
          )}
        </Link>
      ))}
      {images.length === 1 && (
        <div className="card flex items-center justify-center p-6 text-center text-xs text-muted sm:col-span-2">
          More photos coming soon —{" "}
          <Link to="/gallery" className="ml-1 inline-flex items-center gap-1 text-gold">
            view all <ArrowRight size={12} />
          </Link>
        </div>
      )}
    </div>
  );
}
