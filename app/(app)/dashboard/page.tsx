import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { OPEN_STAGES, STAGES } from "@/lib/constants";
import { PageHeader, ScoreBadge, StageBadge, fmtDate, usd } from "@/components/ui";

type Row = {
  id: string; company: string; country: string | null; product: string | null; stage: string;
  score: string | null; quote_value_usd: number | null; order_value_usd: number | null;
  next_action: string | null; next_action_date: string | null; created_at: string; owner_id: string | null;
};

// Weekly targets per export executive, from the lead tracker.
const WEEKLY_TARGETS = { newLeads: 25, firstTouches: 25, followUps: 60, replies: 3, samples: 1, quotes: 1 };

function mondayOfThisWeek() {
  const d = new Date();
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ days?: string; mine?: string }> }) {
  const { supabase, profile } = await requireUser();
  const sp = await searchParams;
  const days = [7, 30, 90, 365].includes(Number(sp.days)) ? Number(sp.days) : 30;
  const mine = sp.mine === "1";
  const since = new Date(Date.now() - days * 86400000).toISOString();
  const week = mondayOfThisWeek().toISOString();

  let lq = supabase.from("leads")
    .select("id, company, country, product, stage, score, quote_value_usd, order_value_usd, next_action, next_action_date, created_at, owner_id")
    .limit(10000);
  if (mine) lq = lq.eq("owner_id", profile.id);
  const { data: leadsData } = await lq;
  const leads = (leadsData ?? []) as Row[];
  const ids = new Set(leads.map((l) => l.id));

  const { data: actsData } = await supabase.from("activities")
    .select("lead_id, type, meta, created_at").gte("created_at", since < week ? since : week)
    .in("type", ["email_sent", "email_reply", "sample", "quote", "order", "call", "whatsapp", "linkedin", "meeting"])
    .limit(20000);
  const acts = (actsData ?? []).filter((a) => ids.has(a.lead_id));
  const inPeriod = acts.filter((a) => a.created_at >= since);
  const inWeek = acts.filter((a) => a.created_at >= week);
  const count = (list: typeof acts, t: string) => list.filter((a) => a.type === t).length;

  const sent = count(inPeriod, "email_sent");
  const replies = count(inPeriod, "email_reply");
  const contactedLeads = new Set(inPeriod.filter((a) => a.type === "email_sent").map((a) => a.lead_id)).size;
  const repliedLeads = new Set(inPeriod.filter((a) => a.type === "email_reply").map((a) => a.lead_id)).size;
  const openPipeline = leads.filter((l) => OPEN_STAGES.includes(l.stage)).reduce((s, l) => s + (l.quote_value_usd || 0), 0);
  const won = leads.filter((l) => l.stage === "6 Order won").reduce((s, l) => s + (l.order_value_usd || 0), 0);

  const { count: teamSize } = await supabase.from("profiles").select("id", { count: "exact", head: true });
  const people = mine ? 1 : Math.max(1, teamSize ?? 1);
  const weekRows = [
    { label: "New leads added", value: leads.filter((l) => l.created_at >= week).length, target: WEEKLY_TARGETS.newLeads },
    { label: "First emails sent", value: inWeek.filter((a) => a.type === "email_sent" && Number((a.meta as { step?: number })?.step ?? 1) <= 1).length, target: WEEKLY_TARGETS.firstTouches },
    { label: "Follow-ups (email, call, WhatsApp)", value: inWeek.filter((a) => (a.type === "email_sent" && Number((a.meta as { step?: number })?.step ?? 1) > 1) || ["call", "whatsapp", "linkedin", "meeting"].includes(a.type)).length, target: WEEKLY_TARGETS.followUps },
    { label: "Replies", value: count(inWeek, "email_reply"), target: WEEKLY_TARGETS.replies },
    { label: "Samples sent", value: count(inWeek, "sample"), target: WEEKLY_TARGETS.samples },
    { label: "Quotes / PIs sent", value: count(inWeek, "quote"), target: WEEKLY_TARGETS.quotes },
  ].map((r) => ({ ...r, target: r.target * people }));

  const byStage = STAGES.map((s) => ({ stage: s, n: leads.filter((l) => l.stage === s).length }));
  const maxStage = Math.max(1, ...byStage.map((s) => s.n));

  const group = (key: "country" | "product") => {
    const m = new Map<string, { n: number; contacted: number; replied: number; orders: number; value: number }>();
    for (const l of leads) {
      const k = l[key] || "Not set";
      const g = m.get(k) ?? { n: 0, contacted: 0, replied: 0, orders: 0, value: 0 };
      g.n++;
      if (l.stage !== "1 New") g.contacted++;
      if (["3 Replied", "4 Sample sent", "5 Negotiation", "6 Order won"].includes(l.stage)) g.replied++;
      if (l.stage === "6 Order won") { g.orders++; g.value += l.order_value_usd || 0; }
      m.set(k, g);
    }
    return [...m.entries()].sort((a, b) => b[1].n - a[1].n);
  };

  const todayStr = new Date().toISOString().slice(0, 10);
  const due = leads
    .filter((l) => OPEN_STAGES.includes(l.stage) && l.next_action_date && l.next_action_date <= todayStr)
    .sort((a, b) => (a.next_action_date! < b.next_action_date! ? -1 : 1))
    .slice(0, 12);

  const { data: recentReplies } = await supabase.from("activities")
    .select("id, lead_id, body, created_at, leads(company, country)")
    .eq("type", "email_reply").order("created_at", { ascending: false }).limit(6);

  const tiles = [
    { label: "Total leads", value: leads.length.toLocaleString(), sub: `${leads.filter((l) => l.created_at >= since).length} added in period` },
    { label: "Emails sent", value: sent.toLocaleString(), sub: `${contactedLeads} leads reached` },
    { label: "Replies", value: replies.toLocaleString(), sub: contactedLeads ? `${Math.round((repliedLeads / contactedLeads) * 100)}% reply rate` : "–" },
    { label: "Samples sent", value: count(inPeriod, "sample").toLocaleString(), sub: `${leads.filter((l) => l.stage === "4 Sample sent").length} waiting feedback` },
    { label: "Open quotes", value: usd(openPipeline), sub: `${leads.filter((l) => l.stage === "5 Negotiation").length} in negotiation` },
    { label: "Orders won", value: usd(won), sub: `${leads.filter((l) => l.stage === "6 Order won").length} customers` },
  ];

  const link = (d: number, m: boolean) => `/dashboard?days=${d}${m ? "&mine=1" : ""}`;

  return (
    <div className="space-y-6">
      <PageHeader title={`Hello, ${profile.full_name?.split(" ")[0] || "there"}`}>
        <div className="flex rounded-lg border border-slate-300 bg-white p-0.5 text-sm">
          {[7, 30, 90, 365].map((d) => (
            <Link key={d} href={link(d, mine)} className={`rounded-md px-2.5 py-1 ${d === days ? "bg-brand-600 text-white" : "text-slate-600"}`}>
              {d === 365 ? "1y" : `${d}d`}
            </Link>
          ))}
        </div>
        <Link href={link(days, !mine)} className="btn-secondary">{mine ? "My leads" : "All visible leads"}</Link>
        <Link href="/leads/quick" className="btn-primary">+ From WhatsApp/email</Link>
      </PageHeader>

      <section className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {tiles.map((t) => (
          <div key={t.label} className="card p-4">
            <div className="text-xs text-slate-500">{t.label}</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{t.value}</div>
            <div className="mt-0.5 text-xs text-slate-500">{t.sub}</div>
          </div>
        ))}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Do today <span className="text-sm font-normal text-slate-500">({due.length})</span></h2>
          {due.length === 0 && <p className="text-sm text-slate-500">Nothing overdue. Add or import new leads to keep the pipeline full.</p>}
          <ul className="divide-y divide-slate-100">
            {due.map((l) => (
              <li key={l.id}>
                <Link href={`/leads/${l.id}`} className="flex items-center gap-3 py-2.5">
                  <ScoreBadge score={l.score} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{l.company}</div>
                    <div className="truncate text-xs text-slate-500">{l.next_action || "Follow up"} · {l.country}</div>
                  </div>
                  <span className={`text-xs ${l.next_action_date! < todayStr ? "font-medium text-rose-600" : "text-slate-500"}`}>{fmtDate(l.next_action_date)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-4">
          <h2 className="mb-3 font-semibold">This week vs target</h2>
          <ul className="space-y-3">
            {weekRows.map((r) => {
              const pct = Math.min(100, Math.round((r.value / r.target) * 100));
              return (
                <li key={r.label}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{r.label}</span>
                    <span className="tabular-nums text-slate-600">{r.value} / {r.target}</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100">
                    <div className={`h-2 rounded-full ${pct >= 100 ? "bg-emerald-500" : "bg-brand-500"}`} style={{ width: `${pct}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Pipeline by stage</h2>
          <ul className="space-y-2">
            {byStage.map((s) => (
              <li key={s.stage}>
                <Link href={`/leads?stage=${encodeURIComponent(s.stage)}`} className="flex items-center gap-3">
                  <span className="w-28 shrink-0"><StageBadge stage={s.stage} /></span>
                  <div className="h-5 flex-1 rounded bg-slate-50">
                    <div className="h-5 rounded bg-brand-500/80" style={{ width: `${(s.n / maxStage) * 100}%` }} />
                  </div>
                  <span className="w-10 text-right text-sm tabular-nums">{s.n}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Latest replies</h2>
          {!recentReplies?.length && <p className="text-sm text-slate-500">No replies yet. They appear here within 30 minutes of arriving in the inbox.</p>}
          <ul className="divide-y divide-slate-100">
            {(recentReplies ?? []).map((r) => {
              const lead = (Array.isArray(r.leads) ? r.leads[0] : r.leads) as { company: string; country: string | null } | null;
              return (
                <li key={r.id}>
                  <Link href={`/leads/${r.lead_id}`} className="block py-2.5">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium">{lead?.company}</span>
                      <span className="text-xs text-slate-500">{fmtDate(r.created_at)}</span>
                    </div>
                    <p className="line-clamp-2 text-xs text-slate-600">{r.body}</p>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {(["country", "product"] as const).map((key) => (
          <section key={key} className="card overflow-x-auto p-4">
            <h2 className="mb-3 font-semibold">By {key}</h2>
            <table className="w-full text-sm">
              <thead className="text-left text-xs text-slate-500">
                <tr><th className="py-1 font-medium">{key === "country" ? "Country" : "Product"}</th><th className="text-right font-medium">Leads</th><th className="text-right font-medium">Contacted</th><th className="text-right font-medium">Engaged</th><th className="text-right font-medium">Orders</th><th className="text-right font-medium">Value</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 tabular-nums">
                {group(key).map(([k, g]) => (
                  <tr key={k}>
                    <td className="py-1.5"><Link className="hover:underline" href={`/leads?${key}=${encodeURIComponent(k)}`}>{k}</Link></td>
                    <td className="text-right">{g.n}</td><td className="text-right">{g.contacted}</td>
                    <td className="text-right">{g.replied}</td><td className="text-right">{g.orders}</td>
                    <td className="text-right">{usd(g.value)}</td>
                  </tr>
                ))}
                {leads.length === 0 && <tr><td colSpan={6} className="py-3 text-slate-500">No leads yet.</td></tr>}
              </tbody>
            </table>
          </section>
        ))}
      </div>
    </div>
  );
}
