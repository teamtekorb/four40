import { requireUser } from "@/lib/auth";
import { mailConfigured } from "@/lib/mail";
import { MERGE_FIELDS } from "@/lib/merge";
import { PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteTemplate, saveTemplate, testTemplate } from "./actions";
import type { EmailTemplate } from "@/lib/types";

export default async function TemplatesPage() {
  const { supabase, profile } = await requireUser();
  const isAdmin = profile.role === "admin";
  const { data } = await supabase.from("email_templates").select("*").order("step");
  const templates = (data ?? []) as EmailTemplate[];
  const { data: stats } = await supabase.from("activities").select("type, meta").in("type", ["email_sent"]).limit(20000);
  const sentByStep = new Map<number, number>();
  for (const s of stats ?? []) {
    const step = Number((s.meta as { step?: number })?.step ?? 0);
    if (step) sentByStep.set(step, (sentByStep.get(step) ?? 0) + 1);
  }
  const nextStep = (templates.at(-1)?.step ?? 0) + 1;

  const Form = ({ t }: { t?: EmailTemplate }) => (
    <form action={saveTemplate.bind(null, t?.id ?? null)} className="space-y-2">
      <div className="grid grid-cols-3 gap-2">
        <div><label className="label">Step</label><input name="step" type="number" min={1} max={10} defaultValue={t?.step ?? nextStep} className="input" disabled={!isAdmin} /></div>
        <div><label className="label">Send on day</label><input name="delay_days" type="number" min={0} defaultValue={t?.delay_days ?? 0} className="input" disabled={!isAdmin} /></div>
        <label className="flex items-end gap-2 pb-2 text-sm"><input type="checkbox" name="active" defaultChecked={t?.active ?? true} disabled={!isAdmin} /> Active</label>
      </div>
      <div><label className="label">Subject</label><input name="subject" defaultValue={t?.subject} className="input" required disabled={!isAdmin} /></div>
      <div><label className="label">Body</label><textarea name="body" rows={9} defaultValue={t?.body} className="input font-mono text-xs" required disabled={!isAdmin} /></div>
      {isAdmin && <button className="btn-primary">{t ? "Save" : "Add step"}</button>}
    </form>
  );

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Email sequence" />
      <div className="card space-y-2 p-4 text-sm text-slate-600">
        <p>Each lead you start gets these emails in order. &quot;Send on day&quot; counts from the first email. Follow-ups go in the same email thread. The sequence stops by itself the moment the lead replies, and anyone who replies &quot;unsubscribe&quot; is marked do-not-contact.</p>
        <p>Placeholders: {MERGE_FIELDS.map((f) => <code key={f} className="mr-1 rounded bg-slate-100 px-1">{`{{${f}}}`}</code>)}</p>
        <p><code className="rounded bg-slate-100 px-1">{"{{ai_opener}}"}</code> is one or two sentences the AI writes for each buyer from their website, so the first email doesn&apos;t read like a mass mailing. It is left out when AI is not set up.</p>
        <p>Sending runs every 30 minutes, up to {process.env.DAILY_SEND_LIMIT || 40} emails a day to protect the mailbox&apos;s reputation.{!mailConfigured() && <b className="text-amber-700"> The sending mailbox is not set up yet.</b>}</p>
      </div>
      {templates.map((t) => (
        <section key={t.id} className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-semibold">Email {t.step} · day {t.delay_days}</h2>
            <span className="text-xs text-slate-500">{sentByStep.get(t.step) ?? 0} sent</span>
          </div>
          <Form t={t} />
          <div className="mt-2 flex gap-2">
            {mailConfigured() && <form action={testTemplate.bind(null, t.id)}><button className="btn-secondary">Send me a test</button></form>}
            {isAdmin && <form action={deleteTemplate.bind(null, t.id)}><ConfirmButton message="Delete this step?" className="btn-danger">Delete</ConfirmButton></form>}
          </div>
        </section>
      ))}
      {isAdmin && (
        <section className="card p-4">
          <h2 className="mb-3 font-semibold">Add a step</h2>
          <Form />
        </section>
      )}
    </div>
  );
}
