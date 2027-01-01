"use client";
import { useEffect, useRef, useState } from "react";
import { blank } from "@/lib/site/clean";
import type { Field, Item, Table } from "@/lib/site/schema";
import { saveSection } from "../actions";
import { MediaField } from "./MediaField";

type FieldProps = { field: Field; value: unknown; onChange: (v: unknown) => void; id: string };
const small = "rounded-md px-2 py-1 text-xs text-slate-600 hover:bg-slate-100 disabled:opacity-30";

export function Editor({ sectionId, fields, initial, anchor }: { sectionId: string; fields: Field[]; initial: Item; anchor: string }) {
  const [data, setData] = useState(initial);
  const [status, setStatus] = useState<"idle" | "waiting" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");
  const [frame, setFrame] = useState(0);
  const latest = useRef(data);
  const dirty = useRef(false);
  const saving = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function save() {
    clearTimeout(timer.current);
    if (saving.current || !dirty.current) return; // a running save picks up newer edits when it ends
    saving.current = true;
    dirty.current = false;
    setStatus("saving");
    let message = "";
    try {
      const r = await saveSection(sectionId, latest.current);
      if (!r.ok) message = r.error;
    } catch { message = "No connection, or you were signed out. Your changes are still on this screen."; }
    saving.current = false;
    if (message) { dirty.current = true; setError(message); setStatus("error"); return; }
    setError("");
    if (dirty.current) { save(); return; }
    setStatus("saved");
    setFrame((n) => n + 1);
  }

  function change(next: Item) {
    latest.current = next;
    dirty.current = true;
    setData(next);
    if (!saving.current) setStatus("waiting");
    clearTimeout(timer.current);
    timer.current = setTimeout(save, 900);
  }

  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => { if (dirty.current || saving.current) e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("beforeunload", warn);
      clearTimeout(timer.current);
      // Leaving the screen within a second of typing: send the last edit anyway.
      if (dirty.current) saveSection(sectionId, latest.current).catch(() => {});
    };
  }, [sectionId]);

  const label = { idle: "Changes save to your draft as you type", waiting: "Editing…", saving: "Saving…", saved: "Saved to draft", error: "Not saved" }[status];
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_390px]">
      <div className="min-w-0 space-y-4">
        <div className="sticky top-0 z-10 -mx-1 flex items-center justify-between gap-3 bg-slate-50 px-1 py-2 text-sm">
          <span role="status" className={status === "error" ? "font-medium text-rose-700" : status === "saved" ? "text-emerald-700" : "text-slate-500"}>{label}{error && `: ${error}`}</span>
          {status === "error" && <button type="button" className="btn-secondary" onClick={save}>Try again</button>}
        </div>
        <div className="card space-y-4 p-4"><Fields fields={fields} item={data} onChange={change} path={sectionId} /></div>
      </div>
      <aside className="hidden xl:block">
        <div className="sticky top-4">
          <p className="mb-2 text-xs text-slate-500">Phone preview of your draft. It refreshes when your changes are saved.</p>
          <iframe key={frame} src={`/website-preview?v=${frame}#${anchor}`} title="Draft preview" className="h-[calc(100dvh-5rem)] w-full rounded-xl border border-slate-200 bg-white" />
        </div>
      </aside>
    </div>
  );
}

function Fields({ fields, item, onChange, path, skipShow }: { fields: Field[]; item: Item; onChange: (v: Item) => void; path: string; skipShow?: boolean }) {
  return (
    <>
      {fields.filter((f) => !(skipShow && f.key === "show")).map((f) => (
        <FieldInput key={f.key} field={f} value={item[f.key]} id={`${path}-${f.key}`} onChange={(v) => onChange({ ...item, [f.key]: v })} />
      ))}
    </>
  );
}

function FieldInput({ field: f, value, onChange, id }: FieldProps) {
  if (f.type === "toggle") {
    return <label className="flex items-center gap-2 text-sm font-medium"><input type="checkbox" className="h-4 w-4" checked={!!value} onChange={(e) => onChange(e.target.checked)} />{f.label}</label>;
  }
  if (f.type === "list") return <ListInput field={f} value={value as Item[]} onChange={onChange} id={id} />;
  const s = value as string;
  const text = { id, value: s, maxLength: f.max ?? (f.type === "textarea" ? 2000 : 300), onChange: (e: { target: { value: string } }) => onChange(e.target.value) };
  let input: React.ReactNode;
  switch (f.type) {
    case "textarea": input = <textarea {...text} rows={Math.min(8, Math.max(2, Math.ceil(s.length / 70)))} className="input" />; break;
    case "color": input = <input id={id} type="color" value={s} onChange={text.onChange} className="h-10 w-20 rounded-lg border border-slate-300 bg-white p-1" />; break;
    case "select": input = <select id={id} value={s} onChange={text.onChange} className="input">{f.options!.map((o) => <option key={o}>{o}</option>)}</select>; break;
    case "image": case "video": case "file": input = <MediaField id={id} kind={f.type} value={s} onChange={onChange} />; break;
    case "strings": input = <LinesInput id={id} value={value as string[]} onChange={onChange} />; break;
    case "table": input = <TableInput value={value as Table} onChange={onChange} />; break;
    case "url": input = <input {...text} type="url" maxLength={600} placeholder="https://" className="input" />; break;
    default: input = <input {...text} className="input" />;
  }
  const badUrl = f.type === "url" && s && !/^https:\/\/\S+$/i.test(s);
  return (
    <div>
      <label className="label" htmlFor={id}>{f.label}</label>
      {input}
      {badUrl && <p className="mt-1 text-xs text-rose-700">Start the address with https://, or it won&apos;t be saved.</p>}
      {f.help && <p className="mt-1 text-xs text-slate-500">{f.help}</p>}
    </div>
  );
}

/** One entry per line. Keeps the raw text while typing, so blank lines don't jump. */
function LinesInput({ id, value, onChange }: { id: string; value: string[]; onChange: (v: string[]) => void }) {
  const [text, setText] = useState(value.join("\n"));
  return <textarea id={id} rows={Math.min(12, Math.max(3, text.split("\n").length + 1))} className="input" value={text}
    onChange={(e) => { setText(e.target.value); onChange(e.target.value.split("\n").map((x) => x.trim()).filter(Boolean)); }} />;
}

function TableInput({ value: t, onChange }: { value: Table; onChange: (v: Table) => void }) {
  const cell = "w-full min-w-24 rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm outline-none focus:border-brand-500";
  const setRow = (r: number, c: number, v: string) => onChange({ ...t, rows: t.rows.map((row, i) => (i === r ? row.map((x, j) => (j === c ? v : x)) : row)) });
  const dropCol = (c: number) => onChange({ head: t.head.filter((_, j) => j !== c), rows: t.rows.map((r) => r.filter((_, j) => j !== c)) });
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-1">
          <thead><tr>{t.head.map((h, c) => (
            <th key={c} className="text-left"><input aria-label={`Column ${c + 1} heading`} className={`${cell} bg-slate-50 font-semibold`} value={h} maxLength={60} onChange={(e) => onChange({ ...t, head: t.head.map((x, j) => (j === c ? e.target.value : x)) })} /></th>
          ))}<th /></tr></thead>
          <tbody>{t.rows.map((r, i) => (
            <tr key={i}>{r.map((v, c) => <td key={c}><input aria-label={`${t.head[c] || `Column ${c + 1}`}, row ${i + 1}`} className={cell} value={v} maxLength={160} onChange={(e) => setRow(i, c, e.target.value)} /></td>)}
              <td className="w-8"><button type="button" className={small} aria-label={`Delete row ${i + 1}`} onClick={() => onChange({ ...t, rows: t.rows.filter((_, j) => j !== i) })}>✕</button></td></tr>
          ))}</tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={small} disabled={!t.head.length || t.rows.length >= 40} onClick={() => onChange({ ...t, rows: [...t.rows, t.head.map(() => "")] })}>+ Add row</button>
        <button type="button" className={small} disabled={t.head.length >= 6} onClick={() => onChange({ head: [...t.head, t.head.length ? "" : "Size"], rows: t.rows.map((r) => [...r, ""]) })}>+ Add column</button>
        {t.head.length > 0 && <button type="button" className={small} onClick={() => { if (!t.rows.some((r) => r.at(-1)) || window.confirm("Remove the last column and its values?")) dropCol(t.head.length - 1); }}>Remove last column</button>}
      </div>
    </div>
  );
}

let nextKey = 1;
function ListInput({ field: f, value: items, onChange, id }: { field: Extract<Field, { type: "list" }>; value: Item[]; onChange: (v: Item[]) => void; id: string }) {
  // Stable keys, so an open item keeps its text boxes when others move or go.
  const [keys, setKeys] = useState(() => items.map(() => nextKey++));
  const [open, setOpen] = useState<number | null>(null);
  const hasShow = f.fields.some((x) => x.key === "show");
  const set = (i: number, v: Item) => onChange(items.map((x, j) => (j === i ? v : x)));
  const move = (i: number, d: number) => {
    const swap = <T,>(a: T[]) => { const b = [...a]; [b[i], b[i + d]] = [b[i + d], b[i]]; return b; };
    setKeys(swap(keys)); onChange(swap(items));
  };
  const add = () => { const k = nextKey++; setKeys([...keys, k]); setOpen(k); onChange([...items, blank(f.fields)]); };
  const remove = (i: number) => {
    if (!window.confirm(`Delete this ${f.noun}?`)) return;
    setKeys(keys.filter((_, j) => j !== i)); onChange(items.filter((_, j) => j !== i));
  };
  return (
    <div>
      <div className="mb-1 text-sm font-semibold">{f.label}</div>
      {f.help && <p className="mb-2 text-xs text-slate-500">{f.help}</p>}
      <ul className="space-y-2">
        {items.map((x, i) => {
          const isOpen = open === keys[i];
          const name = String(x[f.title] || `New ${f.noun}`);
          return (
            <li key={keys[i]} className={`rounded-lg border ${x.show === false ? "border-dashed border-amber-400 bg-amber-50/40" : "border-slate-200 bg-white"}`}>
              <div className="flex items-center gap-1 px-2 py-1.5">
                <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : keys[i])} className="flex min-h-9 min-w-0 flex-1 items-center gap-2 text-left text-sm">
                  <span className={`text-slate-400 transition-transform ${isOpen ? "rotate-90" : ""}`}>›</span>
                  {x.image && <img src={x.image} alt="" className="h-8 w-11 rounded object-cover" />}
                  <span className="truncate font-medium">{name}</span>
                  {typeof x.value === "string" && x.value && <span className="truncate text-slate-500">{x.value}</span>}
                </button>
                {hasShow && <label className="flex items-center gap-1.5 whitespace-nowrap px-1 text-xs text-slate-600"><input type="checkbox" aria-label={`Show ${name}`} checked={x.show !== false} onChange={(e) => set(i, { ...x, show: e.target.checked })} />Show</label>}
                <button type="button" className={small} aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
                <button type="button" className={small} aria-label={`Move ${name} down`} disabled={i === items.length - 1} onClick={() => move(i, 1)}>↓</button>
                <button type="button" className={small} aria-label={`Delete ${name}`} onClick={() => remove(i)}>✕</button>
              </div>
              {!isOpen && x.note && x.show === false && <p className="px-3 pb-2 pl-7 text-xs text-amber-800">{x.note}</p>}
              {isOpen && <div className="space-y-4 border-t border-slate-200 p-3"><Fields fields={f.fields} item={x} onChange={(v) => set(i, v)} path={`${id}-${keys[i]}`} skipShow /></div>}
            </li>
          );
        })}
      </ul>
      <button type="button" className="btn-secondary mt-2" disabled={items.length >= (f.max ?? 30)} onClick={add}>+ Add {f.noun}</button>
    </div>
  );
}
