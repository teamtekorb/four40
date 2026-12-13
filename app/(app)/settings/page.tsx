import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { aiConfigured, AI_MODEL } from "@/lib/ai";
import { mailConfigured } from "@/lib/mail";
import { pushConfigured } from "@/lib/push";
import { ALL_MARKETS, ALL_PRODUCTS, getCompanyProfile, getFinderConfig, getState } from "@/lib/settings";
import { PageHeader } from "@/components/ui";
import { runFinderNow, saveFinder, saveProfile, sendSummaryNow } from "./actions";

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ ok?: string }> }) {
  await requireAdmin();
  const sp = await searchParams;
  const admin = createAdminClient();
  const [cfg, profile, lastCron, { data: runs }] = await Promise.all([
    getFinderConfig(admin),
    getCompanyProfile(admin),
    getState<{ at?: string; result?: unknown }>(admin, "last_cron", {}),
    admin.from("finder_runs").select("*").order("started_at", { ascending: false }).limit(10),
  ]);
  const appUrl = process.env.APP_URL || "https://your-app.vercel.app";
  const count = (m: string) => cfg.modes.filter((x) => x === m).length;
  const status = [
    ["Sending mailbox", mailConfigured()],
    ["AI (lead finder, personalised emails, reply drafts)", aiConfigured()],
    ["Phone alerts", pushConfigured()],
  ] as const;

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Settings" />
      {sp.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{sp.ok === "profile" || sp.ok === "finder" ? "Saved." : sp.ok}</p>}

      <section className="card space-y-2 p-4 text-sm">
        <h2 className="font-semibold">System status</h2>
        {status.map(([label, ok]) => (
          <div key={label} className="flex justify-between"><span>{label}</span><span className={ok ? "text-emerald-700" : "text-amber-700"}>{ok ? "On" : "Not set up"}</span></div>
        ))}
        <div className="flex justify-between"><span>Last automation run</span><span className="text-slate-600">{lastCron.at ? new Date(lastCron.at).toLocaleString("en-GB") : "Never"}</span></div>
        {aiConfigured() && <div className="flex justify-between"><span>AI model</span><span className="text-slate-600">{AI_MODEL}</span></div>}
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">Company facts for AI</h2>
        <p className="text-sm text-slate-600">The AI uses only these facts when it writes emails and reply drafts. Add certificates, capacity, MOQ, payment terms and price ranges so drafts need fewer edits.</p>
        <form action={saveProfile} className="space-y-2">
          <textarea name="profile" rows={8} defaultValue={profile} className="input" />
          <button className="btn-primary">Save facts</button>
        </form>
      </section>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">AI lead finder</h2>
        <p className="text-sm text-slate-600">Runs once a day. Each run picks the next country and product and searches public directories, company websites, B2B buying requests or tender portals. It checks each company&apos;s website, keeps only emails printed there, scores A/B/C and skips anyone already in the app.</p>
        <form action={saveFinder} className="space-y-4 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="enabled" defaultChecked={cfg.enabled} /> Run every day</label>
          <div>
            <div className="label">Countries</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {ALL_MARKETS.map((m) => <label key={m} className="flex items-center gap-1.5"><input type="checkbox" name="markets" value={m} defaultChecked={cfg.markets.includes(m)} />{m}</label>)}
            </div>
          </div>
          <div>
            <div className="label">Products</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {ALL_PRODUCTS.map((p) => <label key={p} className="flex items-center gap-1.5"><input type="checkbox" name="products" value={p} defaultChecked={cfg.products.includes(p)} />{p}</label>)}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div><label className="label">Leads per run</label><input name="perRun" type="number" min={3} max={15} defaultValue={cfg.perRun} className="input" /></div>
            <div><label className="label">Directory runs</label><input name="w_dir" type="number" min={0} max={5} defaultValue={count("directories")} className="input" /></div>
            <div><label className="label">Buying-request runs</label><input name="w_req" type="number" min={0} max={5} defaultValue={count("buyer_requests")} className="input" /></div>
            <div><label className="label">Tender runs</label><input name="w_ten" type="number" min={0} max={5} defaultValue={count("tenders")} className="input" /></div>
          </div>
          <div>
            <label className="label">Start the email sequence automatically for</label>
            <select name="autoStart" defaultValue={cfg.autoStart} className="input">
              <option value="off">Nobody: I review new leads first</option>
              <option value="A">Score A leads with an email</option>
              <option value="AB">Score A and B leads with an email</option>
            </select>
          </div>
          <button className="btn-primary">Save finder settings</button>
        </form>
        <form action={runFinderNow}><button className="btn-secondary" disabled={!aiConfigured()}>Run the finder now (takes 1 to 3 minutes)</button></form>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-left text-xs text-slate-500"><tr><th className="py-1 font-medium">When</th><th className="font-medium">Search</th><th className="text-right font-medium">Added</th><th className="text-right font-medium">Skipped</th><th className="font-medium">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">
              {(runs ?? []).map((r) => (
                <tr key={r.id}>
                  <td className="py-1.5 whitespace-nowrap">{new Date(r.started_at).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</td>
                  <td>{r.target}</td><td className="text-right">{r.added}</td><td className="text-right">{r.skipped}</td>
                  <td className={r.status === "error" ? "text-rose-700" : ""} title={r.error ?? ""}>{r.status}</td>
                </tr>
              ))}
              {!runs?.length && <tr><td colSpan={5} className="py-2 text-slate-500">No runs yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card space-y-3 p-4 text-sm">
        <h2 className="font-semibold">Enquiries from your website</h2>
        <p>Share this page with buyers, or link a &quot;Request a quote&quot; button to it: <a className="text-brand-700 underline" href="/quote" target="_blank">{appUrl}/quote</a></p>
        <p>To keep your own website&apos;s form, point it at the app (set <code>INBOUND_ALLOWED_ORIGINS</code> to your site&apos;s address in Vercel):</p>
        <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 text-xs text-slate-100">{`<form method="post" action="${appUrl}/api/inbound">
  <input name="company" required placeholder="Company">
  <input name="name" required placeholder="Your name">
  <input name="email" type="email" required placeholder="Email">
  <input name="phone" placeholder="WhatsApp">
  <input name="country" placeholder="Country">
  <input name="product" placeholder="Product">
  <textarea name="message"></textarea>
  <input name="fax" style="display:none" tabindex="-1">
  <input type="hidden" name="redirect" value="https://YOUR-SITE/thank-you">
  <button>Request a quote</button>
</form>`}</pre>
        <p className="text-slate-600">Emails to the sending mailbox from new buyers that ask about products or prices also become leads automatically, when AI is set up.</p>
      </section>

      <section className="card space-y-2 p-4 text-sm">
        <h2 className="font-semibold">Monday report</h2>
        <p className="text-slate-600">Every Monday after 8 AM India time, each team member gets last week&apos;s numbers, the replies waiting for an answer, and three focus points.</p>
        <form action={sendSummaryNow}><button className="btn-secondary" disabled={!mailConfigured()}>Send this week&apos;s report now</button></form>
      </section>
    </div>
  );
}
