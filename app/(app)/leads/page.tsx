import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { MARKETS, PRODUCTS, SCORES, STAGES } from "@/lib/constants";
import { PageHeader, ScoreBadge, Select, StageBadge, fmtDate } from "@/components/ui";
import { bulkLeads } from "./actions";
import type { Lead, Profile } from "@/lib/types";

const PAGE = 50;

export default async function LeadsPage({ searchParams }: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { supabase, profile } = await requireUser();
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page) || 1);
  const todayStr = new Date().toISOString().slice(0, 10);

  let q = supabase.from("leads").select("*", { count: "exact" });
  if (sp.q) {
    const term = sp.q.replace(/[%,()]/g, " ").trim();
    q = q.or(`company.ilike.%${term}%,contact_name.ilike.%${term}%,email.ilike.%${term}%,city.ilike.%${term}%,code.ilike.%${term}%`);
  }
  if (sp.stage) q = q.eq("stage", sp.stage);
  if (sp.country) q = sp.country === "Not set" ? q.is("country", null) : q.eq("country", sp.country);
  if (sp.product) q = sp.product === "Not set" ? q.is("product", null) : q.eq("product", sp.product);
  if (sp.score) q = q.eq("score", sp.score);
  if (sp.owner) q = sp.owner === "none" ? q.is("owner_id", null) : q.eq("owner_id", sp.owner);
  if (sp.seq) q = q.eq("seq_status", sp.seq);
  if (sp.source === "ai") q = q.ilike("notes", "AI lead finder%");
  if (sp.source === "inbound") q = q.eq("source", "Inbound website");
  if (sp.due === "1") q = q.lte("next_action_date", todayStr).in("stage", ["1 New", "2 Contacted", "3 Replied", "4 Sample sent", "5 Negotiation"]);

  const sort = sp.sort === "score" ? "score" : sp.sort === "next" ? "next_action_date" : "updated_at";
  q = q.order(sort, { ascending: sort !== "updated_at", nullsFirst: false }).range((page - 1) * PAGE, page * PAGE - 1);

  const { data, count } = await q;
  const leads = (data ?? []) as Lead[];
  const { data: team } = await supabase.from("profiles").select("id, full_name, email, role").order("full_name");
  const people = (team ?? []) as Profile[];
  const nameOf = (id: string | null) => people.find((p) => p.id === id)?.full_name ?? "Unassigned";

  const qs = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) p.set(k, v);
    return `/leads?${p.toString()}`;
  };
  const pages = Math.max(1, Math.ceil((count ?? 0) / PAGE));

  return (
    <div>
      <PageHeader title={`Leads (${count ?? 0})`}>
        <Link href="/leads/quick" className="btn-secondary">From WhatsApp/email</Link>
        <Link href="/leads/import" className="btn-secondary">Import</Link>
        <a href={`/leads/export?${new URLSearchParams(sp as Record<string, string>).toString()}`} className="btn-secondary">Export CSV</a>
        <Link href="/leads/new" className="btn-primary">+ New lead</Link>
      </PageHeader>

      <form className="card mb-4 grid grid-cols-2 gap-2 p-3 md:grid-cols-4 lg:grid-cols-8" action="/leads">
        <input name="q" defaultValue={sp.q} placeholder="Search company, contact, email" className="input col-span-2" />
        <Select name="stage" options={STAGES} value={sp.stage} placeholder="Any stage" />
        <Select name="country" options={MARKETS} value={sp.country} placeholder="Any country" />
        <Select name="product" options={PRODUCTS} value={sp.product} placeholder="Any product" />
        <Select name="score" options={SCORES} value={sp.score} placeholder="Any score" />
        <select name="owner" defaultValue={sp.owner ?? ""} className="input">
          <option value="">Any owner</option>
          <option value="none">Unassigned</option>
          {people.map((p) => <option key={p.id} value={p.id}>{p.full_name || p.email}</option>)}
        </select>
        <div className="flex gap-2">
          <button className="btn-primary flex-1">Filter</button>
          <Link href="/leads" className="btn-secondary">Clear</Link>
        </div>
      </form>

      <div className="mb-3 flex flex-wrap gap-2 text-sm">
        <Link href={qs({ due: sp.due === "1" ? undefined : "1", page: undefined })} className={`rounded-full border px-3 py-1 ${sp.due === "1" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white"}`}>Due today</Link>
        <Link href={qs({ seq: sp.seq === "active" ? undefined : "active", page: undefined })} className={`rounded-full border px-3 py-1 ${sp.seq === "active" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white"}`}>In email sequence</Link>
        <Link href={qs({ seq: sp.seq === "replied" ? undefined : "replied", page: undefined })} className={`rounded-full border px-3 py-1 ${sp.seq === "replied" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white"}`}>Replied</Link>
        <Link href={qs({ source: sp.source === "ai" ? undefined : "ai", page: undefined })} className={`rounded-full border px-3 py-1 ${sp.source === "ai" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white"}`}>Found by AI</Link>
        <Link href={qs({ source: sp.source === "inbound" ? undefined : "inbound", page: undefined })} className={`rounded-full border px-3 py-1 ${sp.source === "inbound" ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white"}`}>Enquiries</Link>
        <span className="ml-auto flex items-center gap-1 text-slate-500">Sort:
          {[["updated", "Recent"], ["score", "Score"], ["next", "Next action"]].map(([k, l]) => (
            <Link key={k} href={qs({ sort: k === "updated" ? undefined : k })} className={(sp.sort ?? "updated") === k ? "font-medium text-brand-700" : ""}>{l}</Link>
          ))}
        </span>
      </div>

      <form action={bulkLeads}>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
          <select name="bulk" className="input w-auto" defaultValue="">
            <option value="" disabled>With selected…</option>
            <option value="start">Start email sequence</option>
            {STAGES.map((s) => <option key={s} value={`stage:${s}`}>Move to {s}</option>)}
            {profile.role === "admin" && people.map((p) => <option key={p.id} value={`owner:${p.id}`}>Assign to {p.full_name || p.email}</option>)}
          </select>
          <button className="btn-secondary">Apply</button>
        </div>

        {/* Desktop table */}
        <div className="card hidden overflow-x-auto md:block">
          <table className="w-full text-sm">
            <thead className="border-b border-slate-200 text-left text-xs text-slate-500">
              <tr>
                <th className="w-8 p-3"></th><th className="p-3 font-medium">Company</th><th className="p-3 font-medium">Country</th>
                <th className="p-3 font-medium">Product</th><th className="p-3 font-medium">Score</th><th className="p-3 font-medium">Stage</th>
                <th className="p-3 font-medium">Next action</th><th className="p-3 font-medium">Owner</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leads.map((l) => (
                <tr key={l.id} className="hover:bg-slate-50">
                  <td className="p-3"><input type="checkbox" name="ids" value={l.id} /></td>
                  <td className="p-3">
                    <Link href={`/leads/${l.id}`} className="font-medium hover:underline">{l.company}</Link>
                    <div className="text-xs text-slate-500">{l.contact_name}{l.seq_status === "active" ? " · ✉ in sequence" : ""}</div>
                  </td>
                  <td className="p-3">{l.country}{l.city ? <span className="text-slate-500">, {l.city}</span> : null}</td>
                  <td className="p-3">{l.product}</td>
                  <td className="p-3"><ScoreBadge score={l.score} /></td>
                  <td className="p-3"><StageBadge stage={l.stage} /></td>
                  <td className="p-3">
                    <div className="max-w-48 truncate">{l.next_action}</div>
                    <div className={`text-xs ${l.next_action_date && l.next_action_date <= todayStr ? "font-medium text-rose-600" : "text-slate-500"}`}>{fmtDate(l.next_action_date)}</div>
                  </td>
                  <td className="p-3 text-slate-600">{nameOf(l.owner_id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile cards */}
        <ul className="space-y-2 md:hidden">
          {leads.map((l) => (
            <li key={l.id} className="card flex items-start gap-3 p-3">
              <input type="checkbox" name="ids" value={l.id} className="mt-1.5" />
              <Link href={`/leads/${l.id}`} className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{l.company}</span>
                  <ScoreBadge score={l.score} />
                </div>
                <div className="truncate text-xs text-slate-500">{[l.country, l.product, l.contact_name].filter(Boolean).join(" · ")}</div>
                <div className="mt-1.5 flex items-center justify-between">
                  <StageBadge stage={l.stage} />
                  <span className={`text-xs ${l.next_action_date && l.next_action_date <= todayStr ? "font-medium text-rose-600" : "text-slate-500"}`}>{fmtDate(l.next_action_date)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </form>

      {leads.length === 0 && (
        <div className="card p-8 text-center text-sm text-slate-500">
          No leads match. <Link className="text-brand-700 underline" href="/leads/new">Add one</Link> or <Link className="text-brand-700 underline" href="/leads/import">import your tracker</Link>.
        </div>
      )}

      {pages > 1 && (
        <div className="mt-4 flex items-center justify-center gap-3 text-sm">
          {page > 1 && <Link className="btn-secondary" href={qs({ page: String(page - 1) })}>← Prev</Link>}
          <span>Page {page} of {pages}</span>
          {page < pages && <Link className="btn-secondary" href={qs({ page: String(page + 1) })}>Next →</Link>}
        </div>
      )}
    </div>
  );
}
