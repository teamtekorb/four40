"use client";
import { createUpload } from "@/app/(app)/website/actions";
import { createClient } from "@/lib/supabase/client";

const MAX_SIDE = 1920;

/** Shrinks large photos and saves them as WebP, so the website stays fast on phones. */
async function shrink(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return file;
  try {
    const bmp = await createImageBitmap(file);
    const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
    if (k === 1 && file.size < 250_000) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bmp.width * k);
    canvas.height = Math.round(bmp.height * k);
    canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
    // Safari can't write WebP and returns PNG instead: keep whichever file is smaller.
    return blob && blob.size < file.size ? new File([blob], file.name, { type: blob.type }) : file;
  } catch {
    return file;
  }
}

export async function uploadFile(original: File): Promise<string> {
  const file = await shrink(original);
  const r = await createUpload(original.name, file.type, file.size);
  if (!r.ok) throw new Error(r.error);
  const { error } = await createClient().storage.from("website").uploadToSignedUrl(r.path, r.token, file, { contentType: file.type, cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return r.url;
}
