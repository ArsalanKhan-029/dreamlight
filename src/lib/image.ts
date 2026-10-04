/** Client-side image compression: max 1600px, ~85% quality, 5 MB limit. */

const MAX_DIMENSION = 1600;
export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export async function compressImage(
  file: File
): Promise<{ blob: Blob; ext: string } | { error: string }> {
  if (!file.type.startsWith("image/")) {
    return { error: "Only JPG, PNG or WebP images are allowed." };
  }
  if (file.size > MAX_FILE_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return { error: `File is ${mb} MB — the limit is 5 MB.` };
  }

  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return { error: "This image could not be read." };

  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const w = Math.round(bitmap.width * scale);
  const h = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { error: "Canvas not supported in this browser." };
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close?.();

  const keepPng = file.type === "image/png";
  const mime = keepPng ? "image/png" : "image/webp";
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, mime, 0.85)
  );
  if (!blob) return { error: "Image compression failed." };

  return { blob, ext: keepPng ? "png" : "webp" };
}
