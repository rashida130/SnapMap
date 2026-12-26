import { MAX_PHOTO_BYTES, MAX_PHOTO_EDGE_PX } from "@/lib/constants";
import type { PreparedPhoto } from "@/lib/types";

// Re-encode pixels only, preserving orientation and aspect ratio without GPS metadata.
export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    const longest = Math.max(image.width, image.height);
    for (let edge = Math.min(longest, MAX_PHOTO_EDGE_PX); edge > 0; edge = Math.floor(edge * 0.75)) {
      canvas.width = Math.max(1, Math.round(image.width * edge / longest));
      canvas.height = Math.max(1, Math.round(image.height * edge / longest));
      ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
      for (const quality of [0.9, 0.78, 0.65]) {
        const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
        if (blob?.type !== "image/webp") throw new Error("WebP unavailable");
        if (blob.size < MAX_PHOTO_BYTES) return { blob, width: canvas.width, height: canvas.height };
      }
    }
    throw new Error("Photo too large");
  } finally {
    image.close();
  }
}
