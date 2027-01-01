import Link from "next/link";
import { ConfirmButton } from "@/components/ConfirmButton";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { hiddenItems } from "@/lib/site/clean";
import { SECTIONS } from "@/lib/site/schema";
import { getDraft, getHistory, getPublished } from "@/lib/site/store";
import { siteUrl } from "@/lib/site/url";
import { discardDraft, publishSite, restoreVersion, unpublishSite } from "./actions";

const when = (d: string) => new Date(d).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default async function WebsitePage({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { supabase } = await requireAdmin();
  const sp = await searchParams;
  const since = new Date(Date.now() - 30 * 86400_000).toISOString();
  const [draft, live, history, { count }] = await Promise.all([
    getDraft(), getPublished(), getHistory(),
    supabase.from("activities").select("id", { count: "exact", head: true }).eq("type", "enquiry").in("subject", ["Enquiry via Website", "Enquiry via Quote page", "Enquiry via Website form"]).gte("created_at", since),
  ]);
  const changed = live ? SECTIONS.filter((s) => JSON.stringify(draft[s.id]) !== JSON.stringify(live.content[s.id])) : [];
  const hidden = hiddenItems(draft);

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader title="Website">
        <a href="/website-preview" target="_blank" className="btn-secondary">Preview draft</a>
        {live && <a href="/" target="_blank" className="btn-secondary">View live site</a>}
        {(!live || changed.length > 0) && (
          <form action={publishSite}>
            <ConfirmButton className="btn-primary" message={live ? "Publish your draft? Visitors will see it straight away." : "Put the website online? Your web address will then show the website, and the CRM opens at /dashboard."}>
              {live ? "Publish changes" : "Publish website"}
            </ConfirmButton>
          </form>
        )}
      </PageHeader>
      {sp.ok && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok}</p>}
      {sp.error && <p role="alert" className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{sp.error}</p>}

      <section className="card grid gap-4 p-4 text-sm sm:grid-cols-3">
        <div>
          <div className="text-slate-500">Status</div>
          <div className={`font-semibold ${live ? "text-emerald-700" : "text-amber-700"}`}>{live ? "Live" : "Not published yet"}</div>
          <div className="text-slate-500">{live ? `${when(live.at)} by ${live.by}` : "Visitors see the CRM login page"}</div>
        </div>
        <div>
          <div className="text-slate-500">Draft</div>
          <div className="font-semibold">{!live ? "Ready to review" : changed.length ? `${changed.length} ${changed.length === 1 ? "section" : "sections"} changed` : "Same as the live site"}</div>
          <div className="break-all text-slate-500">{changed.length ? changed.map((s) => s.title).join(", ") : siteUrl().replace(/^https?:\/\//, "")}</div>
        </div>
        <div>
          <div className="text-slate-500">Website enquiries, last 30 days</div>
          <div className="font-semibold">{count ?? 0}</div>
          <Link href="/leads?source=inbound" className="text-brand-700 underline">Open enquiries</Link>
        </div>
      </section>

      {hidden.length > 0 && (
        <section className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm">
          <h2 className="font-semibold text-amber-900">Hidden from visitors until you switch them on</h2>
          <p className="mb-2 text-amber-900">Confirm or fill in each one, then tick Show.</p>
          <ul className="space-y-1">
            {hidden.map((h) => <li key={h.id}><Link href={`/website/${h.id}`} className="font-medium text-brand-700 underline">{h.title}</Link>: {h.names.join(", ")}</li>)}
          </ul>
        </section>
      )}

      <section>
        <h2 className="mb-2 font-semibold">Edit the website</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {SECTIONS.map((s) => (
            <Link key={s.id} href={`/website/${s.id}`} className="card p-4 hover:border-brand-500">
              <div className="font-medium">{s.title}</div><div className="text-sm text-slate-500">{s.desc}</div>
            </Link>
          ))}
          <Link href="/website/media" className="card p-4 hover:border-brand-500">
            <div className="font-medium">Photos, videos and files</div><div className="text-sm text-slate-500">Upload and manage everything used on the site</div>
          </Link>
        </div>
      </section>

      {history.length > 0 && (
        <section className="card p-4 text-sm">
          <h2 className="mb-2 font-semibold">Published versions</h2>
          <ul className="divide-y divide-slate-100">
            {history.map((v) => (
              <li key={v.at} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span>{when(v.at)} by {v.by}{v.at === live?.at && <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-xs text-emerald-800">Live</span>}</span>
                {v.at !== live?.at && <form action={restoreVersion.bind(null, v.at)}><ConfirmButton className="text-brand-700 underline" message="Copy this version into your draft? It replaces your current draft.">Copy to draft</ConfirmButton></form>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {live && (
        <div className="flex flex-wrap gap-2">
          {changed.length > 0 && <form action={discardDraft}><ConfirmButton className="btn-secondary" message="Throw away your unpublished changes?">Discard draft changes</ConfirmButton></form>}
          <form action={unpublishSite}><ConfirmButton className="btn-danger" message="Take the website offline? Visitors will see the login page instead.">Take website offline</ConfirmButton></form>
        </div>
      )}
    </div>
  );
}
