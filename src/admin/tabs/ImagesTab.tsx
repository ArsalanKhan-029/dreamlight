import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  ImagePlus,
  Loader2,
  Star,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { api } from "../../lib/data";
import type { GalleryImage, SiteImage } from "../../lib/types";
import { useToast } from "../../context/ToastContext";
import { MAX_FILE_BYTES } from "../../lib/image";

interface Pending {
  file: File;
  preview: string;
  target: "hero" | "gallery";
}

export default function ImagesTab() {
  const { push } = useToast();
  const [gallery, setGallery] = useState<GalleryImage[] | null>(null);
  const [siteImages, setSiteImages] = useState<SiteImage[] | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const [caption, setCaption] = useState("");
  const [featured, setFeatured] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState<"hero" | "gallery" | null>(null);
  const heroInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);

  const reload = useCallback(async () => {
    try {
      const [g, s] = await Promise.all([api.getGallery(), api.getSiteImages()]);
      setGallery(g);
      setSiteImages(s);
    } catch (e) {
      push(String(e), "error");
      setGallery([]);
      setSiteImages([]);
    }
  }, [push]);

  useEffect(() => {
    void reload();
  }, [reload]);

  function pick(file: File | undefined, target: "hero" | "gallery") {
    if (!file) return;
    if (!file.type.startsWith("image/")) return push("Only JPG, PNG or WebP images.", "error");
    if (file.size > MAX_FILE_BYTES) {
      return push(`File is ${(file.size / 1048576).toFixed(1)} MB — the limit is 5 MB.`, "error");
    }
    const reader = new FileReader();
    reader.onload = () =>
      setPending({ file, preview: String(reader.result), target });
    reader.readAsDataURL(file);
  }

  async function savePending() {
    if (!pending) return;
    setBusy(true);
    const res =
      pending.target === "hero"
        ? await api.uploadSiteImage("hero", pending.file)
        : await api.uploadGallery(pending.file, caption, featured);
    setBusy(false);
    if (res.error) return push(res.error, "error");
    push(pending.target === "hero" ? "Hero image updated." : "Photo uploaded.", "success");
    setPending(null);
    setCaption("");
    setFeatured(true);
    await reload();
  }

  async function patchGallery(id: string, patch: Partial<GalleryImage>, msg?: string) {
    const res = await api.updateGallery(id, patch);
    if (res.error) return push(res.error, "error");
    if (msg) push(msg, "success");
    await reload();
  }

  async function move(index: number, dir: -1 | 1) {
    if (!gallery) return;
    const target = index + dir;
    if (target < 0 || target >= gallery.length) return;
    const a = gallery[index];
    const b = gallery[target];
    const r1 = await api.updateGallery(a.id, { sort_order: b.sort_order });
    const r2 = await api.updateGallery(b.id, { sort_order: a.sort_order });
    if (r1.error || r2.error) return push(r1.error || r2.error || "Reorder failed.", "error");
    await reload();
  }

  async function remove(id: string) {
    if (!confirm("Delete this image? This cannot be undone.")) return;
    const res = await api.deleteGallery(id);
    if (res.error) return push(res.error, "error");
    push("Image deleted.", "success");
    await reload();
  }

  const hero = siteImages?.find((s) => s.key === "hero");

  const dropZone = (target: "hero" | "gallery") => ({
    onDragOver: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(target);
    },
    onDragLeave: () => setDragOver(null),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(null);
      pick(e.dataTransfer.files?.[0], target);
    },
  });

  return (
    <div className="space-y-8">
      <Section
        title="Hero Banner"
        hint="Top of the home page — the big background behind “Make an occasion of it.”"
      >
        <div
          className={`flex flex-col gap-4 rounded-xl border-2 border-dashed p-4 sm:flex-row sm:items-center ${
            dragOver === "hero" ? "border-amber-400 bg-amber-50" : "border-stone-300 bg-white"
          }`}
          {...dropZone("hero")}
        >
          {hero ? (
            <img
              src={hero.image_url}
              alt="Current hero banner"
              className="h-28 w-full rounded-lg object-cover sm:w-56"
            />
          ) : (
            <div className="flex h-28 w-full items-center justify-center rounded-lg bg-stone-100 text-xs text-stone-400 sm:w-56">
              No hero image set
            </div>
          )}
          <div className="flex-1">
            <p className="text-sm font-medium">Replace hero image</p>
            <p className="mb-3 text-xs text-stone-400">JPG, PNG or WebP · up to 5 MB · compressed automatically</p>
            <div className="flex gap-2">
              <button
                onClick={() => heroInput.current?.click()}
                className="flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-700"
              >
                <UploadCloud size={14} /> Choose image
              </button>
              {hero && (
                <button
                  onClick={async () => {
                    const r = await api.deleteSiteImage("hero");
                    if (r.error) push(r.error, "error");
                    else {
                      push("Hero image removed.", "success");
                      await reload();
                    }
                  }}
                  className="flex items-center gap-1.5 rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-600 hover:bg-stone-50"
                >
                  <Trash2 size={14} /> Remove
                </button>
              )}
            </div>
            <input
              ref={heroInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0], "hero")}
            />
          </div>
        </div>
      </Section>

      <Section
        title="Gallery photos"
        hint="“Gallery – Featured” = the 5–6 shown in See the Gallery in Action. “Gallery – Full” = everything after View Full Gallery. Tick Featured to appear in both."
      >
        <div
          className={`rounded-xl border-2 border-dashed p-4 ${
            dragOver === "gallery" ? "border-amber-400 bg-amber-50" : "border-stone-300 bg-white"
          }`}
          {...dropZone("gallery")}
        >
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => galleryInput.current?.click()}
              className="flex items-center gap-1.5 rounded-lg bg-stone-900 px-3 py-2 text-xs font-medium text-white hover:bg-stone-700"
            >
              <ImagePlus size={14} /> Upload gallery photo
            </button>
            <span className="text-xs text-stone-400">
              drag &amp; drop here, or use the button · JPG/PNG/WebP · ≤ 5 MB
            </span>
            <input
              ref={galleryInput}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => pick(e.target.files?.[0], "gallery")}
            />
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium text-stone-500">Caption (optional)</span>
              <input
                className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="e.g. Birthday setup with balloons"
                disabled={!pending}
              />
            </label>
            <label className="flex items-center gap-2 pt-5 text-sm">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                disabled={!pending}
                className="h-4 w-4 accent-amber-600"
              />
              Show in featured section
            </label>
          </div>
        </div>

        {gallery === null ? (
          <div className="mt-6 flex items-center gap-2 text-sm text-stone-400">
            <Loader2 size={15} className="animate-spin" /> Loading photos…
          </div>
        ) : gallery.length === 0 ? (
          <p className="mt-6 rounded-xl bg-white p-6 text-center text-sm text-stone-400">
            No gallery photos yet — upload your first one above.
          </p>
        ) : (
          <ul className="mt-6 space-y-3">
            {gallery.map((img, i) => (
              <li
                key={img.id}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-stone-200 bg-white p-3"
              >
                <img
                  src={img.image_url}
                  alt={img.caption ?? "Gallery"}
                  loading="lazy"
                  className="h-16 w-16 rounded-lg object-cover"
                />
                <input
                  className="min-w-[160px] flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none"
                  defaultValue={img.caption ?? ""}
                  onBlur={(e) => {
                    if (e.target.value !== (img.caption ?? "")) {
                      void patchGallery(img.id, { caption: e.target.value || null });
                    }
                  }}
                  placeholder="Add a caption…"
                />
                <button
                  onClick={() => void patchGallery(img.id, { is_featured: !img.is_featured })}
                  title={img.is_featured ? "Featured — click to remove" : "Not featured — click to feature"}
                  className={`flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs ${
                    img.is_featured
                      ? "border-amber-300 bg-amber-50 text-amber-700"
                      : "border-stone-300 text-stone-400 hover:bg-stone-50"
                  }`}
                >
                  <Star size={13} fill={img.is_featured ? "currentColor" : "none"} /> Featured
                </button>
                <span className="flex">
                  <button
                    onClick={() => void move(i, -1)}
                    disabled={i === 0}
                    aria-label="Move up"
                    className="rounded-lg border border-stone-300 p-2 text-stone-500 hover:bg-stone-50 disabled:opacity-30"
                  >
                    <ArrowUp size={13} />
                  </button>
                  <button
                    onClick={() => void move(i, 1)}
                    disabled={i === gallery.length - 1}
                    aria-label="Move down"
                    className="ml-1 rounded-lg border border-stone-300 p-2 text-stone-500 hover:bg-stone-50 disabled:opacity-30"
                  >
                    <ArrowDown size={13} />
                  </button>
                </span>
                <button
                  onClick={() => void remove(img.id)}
                  aria-label="Delete image"
                  className="rounded-lg border border-stone-300 p-2 text-red-500 hover:bg-red-50"
                >
                  <Trash2 size={13} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {/* Preview before saving */}
      {pending && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl">
            <h3 className="text-sm font-semibold">
              Preview — {pending.target === "hero" ? "Hero banner" : "Gallery photo"}
            </h3>
            <p className="mb-3 text-xs text-stone-400">
              Compressed automatically before saving. The image appears after you press Save.
            </p>
            <img src={pending.preview} alt="Upload preview" className="max-h-72 w-full rounded-lg object-contain bg-stone-100" />
            <div className="mt-4 flex justify-end gap-2">
              <button
                onClick={() => setPending(null)}
                className="flex items-center gap-1 rounded-lg border border-stone-300 px-3 py-2 text-xs text-stone-600 hover:bg-stone-50"
              >
                <X size={13} /> Cancel
              </button>
              <button
                onClick={savePending}
                disabled={busy}
                className="flex items-center gap-1 rounded-lg bg-amber-600 px-4 py-2 text-xs font-medium text-white hover:bg-amber-700 disabled:opacity-50"
              >
                {busy ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Save
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-sm font-semibold text-stone-700">{title}</h2>
      <p className="mb-3 mt-1 text-xs text-stone-400">{hint}</p>
      {children}
    </section>
  );
}
