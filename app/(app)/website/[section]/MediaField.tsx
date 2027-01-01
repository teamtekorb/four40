"use client";
import { useRef, useState } from "react";
import { uploadFile } from "@/components/site/upload";
import { ACCEPT, type Media } from "@/lib/site/mediaTypes";
import { getMedia } from "../actions";

export function MediaField({ id, kind, value, onChange }: { id: string; kind: Media["kind"]; value: string; onChange: (v: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [library, setLibrary] = useState<Media[] | null>(null);
  const input = useRef<HTMLInputElement>(null);

  async function upload(f?: File) {
    if (!f) return;
    setBusy(true); setError("");
    try { onChange(await uploadFile(f)); } catch (e) { setError((e as Error).message); }
    setBusy(false);
    if (input.current) input.current.value = "";
  }
  async function open() {
    if (library) return setLibrary(null);
    setError("");
    const r = await getMedia();
    if (r.ok) setLibrary(r.media.filter((m) => m.kind === kind)); else setError(r.error);
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-3">
        {value && kind === "image" && <img src={value} alt="" className="h-20 w-28 rounded-lg border border-slate-200 bg-slate-100 object-cover" />}
        {value && kind === "video" && <video src={value} muted preload="metadata" className="h-20 w-36 rounded-lg bg-slate-900 object-cover" />}
        {value && kind === "file" && <a href={value} target="_blank" rel="noopener" className="text-sm text-brand-700 underline">Open current file</a>}
        {!value && <span className="text-sm text-slate-500">None</span>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" disabled={busy} onClick={() => input.current?.click()}>{busy ? "Uploading…" : "Upload"}</button>
          <button type="button" className="btn-secondary" onClick={open}>{library ? "Close library" : "Choose from library"}</button>
          {value && <button type="button" className="btn text-slate-600 hover:bg-slate-100" onClick={() => onChange("")}>Remove</button>}
        </div>
      </div>
      <input ref={input} id={id} type="file" accept={ACCEPT(kind)} className="hidden" onChange={(e) => upload(e.target.files?.[0])} />
      {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      {library && (
        <div className="grid max-h-72 grid-cols-3 gap-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2 sm:grid-cols-4">
          {library.map((m) => (
            <button type="button" key={m.url} title={m.name} onClick={() => { onChange(m.url); setLibrary(null); }}
              className={`overflow-hidden rounded-md border bg-white text-left ${m.url === value ? "border-brand-600 ring-2 ring-brand-100" : "border-slate-200"}`}>
              {kind === "image" ? <img src={m.url} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" /> : kind === "video" ? <video src={m.url} muted preload="metadata" className="aspect-[4/3] w-full object-cover" /> : null}
              <span className="block truncate px-1.5 py-1 text-[11px] text-slate-600">{m.name}</span>
            </button>
          ))}
          {!library.length && <p className="col-span-full p-2 text-sm text-slate-500">Nothing here yet. Upload a file first.</p>}
        </div>
      )}
    </div>
  );
}
