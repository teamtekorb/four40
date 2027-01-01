"use client";
import { useEffect, useState } from "react";
import { uploadFile } from "@/components/site/upload";
import { MEDIA_TYPES, type Media } from "@/lib/site/mediaTypes";
import { getMedia, removeMedia } from "../actions";

export function Library() {
  const [media, setMedia] = useState<Media[] | null>(null);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");

  async function load() {
    const r = await getMedia();
    if (r.ok) setMedia(r.media); else { setError(r.error); setMedia([]); }
  }
  useEffect(() => { load(); }, []);

  async function upload(files: FileList | null, input: HTMLInputElement) {
    const list = [...(files ?? [])];
    const failed: string[] = [];
    setError("");
    for (const [i, f] of list.entries()) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      try { await uploadFile(f); } catch (e) { failed.push(`${f.name}: ${(e as Error).message}`); }
    }
    input.value = "";
    setBusy("");
    if (failed.length) setError(failed.join(" "));
    await load();
  }
  async function remove(m: Media) {
    if (!window.confirm(`Delete ${m.name}? This can't be undone.`)) return;
    setError("");
    const r = await removeMedia(m.name);
    if (!r.ok) setError(r.error); else await load();
  }

  return (
    <div className="space-y-4">
      <label className={`card block cursor-pointer border-dashed p-6 text-center text-sm focus-within:ring-2 focus-within:ring-brand-500 ${busy ? "opacity-60" : "hover:border-brand-500"}`}>
        <span className="font-medium text-brand-700">{busy || "Upload photos, videos or PDFs"}</span>
        <span className="mt-1 block text-slate-500">Up to 50 MB each. Large photos are made smaller automatically. Files here can be opened by anyone with the link.</span>
        <input type="file" multiple disabled={!!busy} accept={Object.keys(MEDIA_TYPES).join(",")} className="sr-only" onChange={(e) => upload(e.target.files, e.target)} />
      </label>
      {error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
      {!media ? <p className="text-sm text-slate-500">Loading…</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {media.map((m) => (
            <li key={m.url} className="card overflow-hidden text-xs">
              <a href={m.url} target="_blank" rel="noopener">
                {m.kind === "image" ? <img src={m.url} alt={m.name} loading="lazy" className="aspect-[4/3] w-full bg-slate-100 object-cover" />
                  : m.kind === "video" ? <video src={m.url} muted preload="metadata" className="aspect-[4/3] w-full bg-slate-900 object-cover" />
                    : <span className="flex aspect-[4/3] items-center justify-center bg-slate-100 text-base font-semibold text-slate-500">PDF</span>}
              </a>
              <div className="flex items-center justify-between gap-2 p-2">
                <span className="min-w-0"><span className="block truncate" title={m.name}>{m.name}</span><span className="text-slate-500">{m.builtIn ? "Comes with the site" : m.size ? `${Math.max(1, Math.round(m.size / 1024))} KB` : ""}</span></span>
                {!m.builtIn && <button type="button" className="text-rose-700" onClick={() => remove(m)}>Delete</button>}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
