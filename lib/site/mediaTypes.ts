export type Media = { url: string; name: string; kind: "image" | "video" | "file"; size?: number; builtIn: boolean };
export const MAX_UPLOAD = 50 * 1024 * 1024; // Supabase free plan limit
export const MEDIA_TYPES: Record<string, { kind: Media["kind"]; ext: string }> = {
  "image/jpeg": { kind: "image", ext: "jpg" },
  "image/png": { kind: "image", ext: "png" },
  "image/webp": { kind: "image", ext: "webp" },
  "image/avif": { kind: "image", ext: "avif" },
  "video/mp4": { kind: "video", ext: "mp4" },
  "video/webm": { kind: "video", ext: "webm" },
  "application/pdf": { kind: "file", ext: "pdf" },
};
export const ACCEPT = (kind: Media["kind"]) => Object.entries(MEDIA_TYPES).filter(([, t]) => t.kind === kind).map(([m]) => m).join(",");
