import { DATE_FIELDS, IMPORT_FIELDS, NUMERIC_FIELDS } from "./columns";
import { STAGES } from "./constants";

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Extra header names people often use, so a Google Sheet or portal export also maps.
const ALIASES: Record<string, string[]> = {
  company: ["companyname", "organisation", "organization", "buyer", "name"],
  contact_name: ["contact", "contactperson", "fullname"],
  email: ["emailaddress", "mail"],
  phone: ["whatsapp", "phonenumber", "mobile", "tel", "telephone"],
  product: ["product", "products"],
  website: ["url", "web"],
  linkedin_url: ["linkedin"],
};

export type Cell = string | number | boolean | Date | null | undefined;

export function buildHeaderMap(headers: Cell[]) {
  const map: Record<number, string> = {};
  headers.forEach((h, i) => {
    if (h == null) return;
    const n = norm(String(h));
    const exact = IMPORT_FIELDS.find(([label]) => norm(label) === n);
    if (exact) { map[i] = exact[1]; return; }
    const alias = Object.entries(ALIASES).find(([, list]) => list.includes(n));
    if (alias && !Object.values(map).includes(alias[0])) map[i] = alias[0];
  });
  return map;
}

function toDate(v: Cell) {
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  const s = String(v).trim();
  const d = new Date(s);
  return isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

export function rowsToLeads(rows: Cell[][]) {
  if (rows.length < 2) return { leads: [], mapped: [] as string[] };
  const map = buildHeaderMap(rows[0]);
  const leads: Record<string, string | number | null>[] = [];
  for (const row of rows.slice(1)) {
    const lead: Record<string, string | number | null> = {};
    for (const [idx, field] of Object.entries(map)) {
      const v = row[Number(idx)];
      if (v == null || String(v).trim() === "") continue;
      if (NUMERIC_FIELDS.includes(field)) {
        const n = Number(String(v).replace(/[$,\s]/g, ""));
        if (!isNaN(n)) lead[field] = n;
      } else if (DATE_FIELDS.includes(field)) {
        lead[field] = toDate(v);
      } else {
        lead[field] = String(v).trim();
      }
    }
    if (!lead.company || /sample row, delete/i.test(String(lead.company))) continue;
    if (lead.stage && !(STAGES as readonly string[]).includes(String(lead.stage))) delete lead.stage;
    if (lead.score && !["A", "B", "C"].includes(String(lead.score).toUpperCase())) delete lead.score;
    else if (lead.score) lead.score = String(lead.score).toUpperCase();
    leads.push(lead);
  }
  const labels = Object.values(map).map((f) => IMPORT_FIELDS.find(([, k]) => k === f)?.[0] ?? f);
  return { leads, mapped: labels };
}
