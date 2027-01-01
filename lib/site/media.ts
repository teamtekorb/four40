import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { MAX_UPLOAD, MEDIA_TYPES, type Media } from "./mediaTypes";

export const BUCKET = "website";

const BUILT_IN: [string, Media["kind"]][] = [
  ...["factory", "f1", "f2", "f3", "hero-poster", "tour-poster", "z-baby", "z-newborn", "reusable", "mommy", "z-adult", "adult", "simper", "z-pads", "night", "wipes", "bedbath"]
    .map((n): [string, Media["kind"]] => [`/site/img/${n}.webp`, "image"]),
  ["/site/hero.mp4", "video"], ["/site/tour.mp4", "video"],
];

export async function listMedia(): Promise<Media[]> {
  const builtIn = BUILT_IN.map(([url, kind]) => ({ url, kind, name: url.split("/").pop()!, builtIn: true }));
  const bucket = createAdminClient().storage.from(BUCKET);
  const { data, error } = await bucket.list("", { limit: 1000, sortBy: { column: "created_at", order: "desc" } });
  if (error) {
    if (/not found/i.test(error.message)) return builtIn; // nothing uploaded yet
    throw new Error(error.message);
  }
  const uploaded = (data ?? []).filter((f) => f.id).map((f) => ({
    url: bucket.getPublicUrl(f.name).data.publicUrl, name: f.name, size: Number(f.metadata?.size) || undefined, builtIn: false,
    kind: MEDIA_TYPES[String(f.metadata?.mimetype)]?.kind ?? ("file" as const),
  }));
  return [...uploaded, ...builtIn];
}

/** Gives the browser a one-time address to upload to, so large videos skip the 4.5 MB server limit. */
export async function startUpload(name: string, type: string, size: number) {
  const t = MEDIA_TYPES[type];
  if (!t) throw new Error("Use a JPG, PNG, WebP or AVIF picture, an MP4 or WebM video, or a PDF.");
  if (!(size > 0 && size <= MAX_UPLOAD)) throw new Error("The file is larger than 50 MB.");
  const storage = createAdminClient().storage;
  const { error: missing } = await storage.getBucket(BUCKET);
  if (missing) {
    const { error } = await storage.createBucket(BUCKET, { public: true, fileSizeLimit: MAX_UPLOAD, allowedMimeTypes: Object.keys(MEDIA_TYPES) });
    if (error && !/exists/i.test(error.message)) throw new Error(error.message);
  }
  const base = name.replace(/\.[^.]*$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50) || "file";
  const path = `${base}-${Date.now().toString(36)}.${t.ext}`;
  const { data, error } = await storage.from(BUCKET).createSignedUploadUrl(path);
  if (error) throw new Error(error.message);
  return { path, token: data.token, url: storage.from(BUCKET).getPublicUrl(path).data.publicUrl };
}

export async function deleteMedia(name: string) {
  const { error } = await createAdminClient().storage.from(BUCKET).remove([name]);
  if (error) throw new Error(error.message);
}
