import { DEFAULT_CONTENT } from "./defaults";
import { SECTIONS, type Field, type Item, type SectionId } from "./schema";

export type SiteContent = Record<SectionId, Item>;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
// Only our own files and https links, so nothing like javascript: can reach an href or src.
// Our own storage is named too, because a local Supabase runs on http.
const STORAGE = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/`;
const safeUrl = (v: unknown) => {
  const s = str(v, 600).trim();
  if (/[\s"'<>\\]/.test(s)) return "";
  return /^(https:\/\/|\/site\/)./i.test(s) || s.startsWith(STORAGE) ? s : "";
};

function cleanValue(f: Field, v: unknown): unknown {
  switch (f.type) {
    case "toggle": return typeof v === "boolean" ? v : !!f.def;
    case "textarea": return str(v, f.max ?? 2000);
    case "color": return typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : "#34368f";
    case "image": case "video": case "file": case "url": return safeUrl(v);
    case "select": return f.options?.includes(String(v)) ? v : f.options?.[0] ?? "";
    case "strings": return (Array.isArray(v) ? v : []).slice(0, 80).map((x) => str(x, 160)).filter((x) => x.trim());
    case "table": {
      const t = (v ?? {}) as { head?: unknown[]; rows?: unknown[][] };
      const head = (Array.isArray(t.head) ? t.head : []).slice(0, 6).map((x) => str(x, 60));
      const rows = (Array.isArray(t.rows) ? t.rows : []).slice(0, 40).map((r) => head.map((_, i) => str(Array.isArray(r) ? r[i] : "", 160)));
      return { head, rows };
    }
    case "list": return (Array.isArray(v) ? v : []).slice(0, f.max ?? 30).map((x) => cleanItem(f.fields, x));
    default: return str(v, f.max ?? 300);
  }
}

export function cleanItem(fields: Field[], raw: unknown): Item {
  const r = (raw && typeof raw === "object" ? raw : {}) as Item;
  return Object.fromEntries(fields.map((f) => [f.key, cleanValue(f, r[f.key])]));
}

/** Rebuilds stored content in schema order. Sections or fields never saved get the starting content. */
export function completeContent(raw: unknown): SiteContent {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, Item>;
  return Object.fromEntries(SECTIONS.map((s) => [s.id, cleanItem(s.fields, { ...DEFAULT_CONTENT[s.id], ...r[s.id] })])) as SiteContent;
}

/** What visitors may see: switched-off items and private notes are removed. */
export function liveContent(c: SiteContent): SiteContent {
  const strip = (fields: Field[], item: Item): Item =>
    Object.fromEntries(fields.filter((f) => !("private" in f && f.private)).map((f) => [
      f.key,
      f.type === "list" ? (item[f.key] as Item[]).filter((x) => x.show !== false).map((x) => strip(f.fields, x)) : item[f.key],
    ]));
  return Object.fromEntries(SECTIONS.map((s) => [s.id, c[s.id].show === false ? { ...strip(s.fields, blank(s.fields)), show: false } : strip(s.fields, c[s.id])])) as SiteContent;
}

export function blank(fields: Field[]): Item {
  return cleanItem(fields, {});
}

/** Items switched off, for the "waiting for you" list in the admin. */
export function hiddenItems(c: SiteContent) {
  return SECTIONS.map((s) => {
    const names: string[] = [];
    const walk = (fields: Field[], item: Item) => fields.forEach((f) => {
      if (f.type !== "list") return;
      for (const x of item[f.key] as Item[]) {
        if (x.show === false) names.push(String(x[f.title] || f.noun)); else walk(f.fields, x);
      }
    });
    if (c[s.id].show === false) names.push("Whole section"); else walk(s.fields, c[s.id]);
    return { id: s.id, title: s.title, names };
  }).filter((x) => x.names.length);
}
