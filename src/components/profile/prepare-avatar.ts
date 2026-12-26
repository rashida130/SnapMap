import { MAX_PHOTO_BYTES } from "@/lib/constants";
import type { PreparedPhoto } from "@/lib/types";

export async function prepareAvatar(file: File): Promise<PreparedPhoto> {
  const image = await createImageBitmap(file);
  try {
    const edge = Math.min(image.width, image.height);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(edge, 512);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    ctx.drawImage(image, (image.width - edge) / 2, (image.height - edge) / 2,
      edge, edge, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.9, 0.75, 0.5]) {
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, "image/webp", quality));
      if (blob?.type === "image/webp" && blob.size < MAX_PHOTO_BYTES) {
        return { blob, width: canvas.width, height: canvas.height };
      }
    }
    throw new Error("Could not encode avatar");
  } finally {
    image.close();
  }
}
