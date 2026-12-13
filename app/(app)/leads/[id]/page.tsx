import Link from "next/link";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { STAGES, SCORE_HELP } from "@/lib/constants";
import { mailConfigured } from "@/lib/mail";
import { mergeFields } from "@/lib/merge";
import { LeadForm } from "@/components/LeadForm";
import { ScoreBadge, StageBadge, fmtDate, usd } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteLead, logActivity, sendOneOff, sequenceAction, setStage, updateLead } from "../actions";
import type { Activity, Lead, Profile } from "@/lib/types";

const ACT_LABEL: Record<string, string> = {
  email_sent: "Email sent", email_reply: "Reply received", call: "Call", whatsapp: "WhatsApp",
  linkedin: "LinkedIn", meeting: "Meeting", note: "Note", stage_change: "Stage", sample: "Sample sent",
  quote: "Quote / PI", order: "Order won",
};
const ACT_DOT: Record<string, string> = {
  email_sent: "bg-sky-500", email_reply: "bg-amber-500", call: "bg-emerald-500", whatsapp: "bg-green-500",
  stage_change: "bg-slate-400", order: "bg-emerald-700", sample: "bg-violet-500", quote: "bg-orange-500",
};

export default async function LeadPage({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ dup?: string; edit?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const { supabase, profile } = await requireUser();
  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).maybeSingle<Lead>();
  if (!lead) notFound();
  const [{ data: acts }, { data: team }, { data: tpls }] = await Promise.all([
    supabase.from("activities").select("*").eq("lead_id", id).order("created_at", { ascending: false }).limit(200),
    supabase.from("profiles").select("*").order("full_name"),
    supabase.from("email_templates").select("step, delay_days").eq("active", true).order("step"),
  ]);
  const people = (team ?? []) as Profile[];
  const activities = (acts ?? []) as Activity[];
  const nameOf = (uid: string | null) => people.find((p) => p.id === uid)?.full_name ?? "";
  const owner = nameOf(lead.owner_id) || "Unassigned";
  const isAdmin = profile.role === "admin";

  const phoneDigits = (lead.phone || "").replace(/[^\d]/g, "");
  const sender = profile.full_name || "Four40 Healthcare";
  const waText = mergeFields(
    "Hello {{first_name}}, this is {{sender_name}} from Four40 Healthcare, India (ISO 9001 manufacturer of adult diapers, baby diapers, sanitary pads and wet wipes). We supply importers in {{country}}. Could I share our {{product}} catalogue and FOB prices?",
    lead, sender,
  );
  const totalSteps = tpls?.length ?? 0;
  const seqLabel: Record<string, string> = {
    none: "Not started", active: "Running", paused: "Paused", replied: "Stopped: they replied", done: "Finished",
  };

  const upd = updateLead.bind(null, id);
  const stageAct = setStage.bind(null, id);
  const logAct = logActivity.bind(null, id);
  const oneOff = sendOneOff.bind(null, id);
  const seq = (a: "start" | "pause" | "resume" | "stop") => sequenceAction.bind(null, id, a);

  return (
    <div className="space-y-5">
      {sp.dup && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">A lead with this email already exists, so you were brought to it.</p>}

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/leads" className="text-sm text-slate-500">← Leads</Link>
          <h1 className="mt-1 text-xl font-semibold md:text-2xl">{lead.company}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600">
            <span className="text-xs text-slate-400">{lead.code}</span>
            <StageBadge stage={lead.stage} />
            <span title={lead.score ? SCORE_HELP[lead.score] : ""}><ScoreBadge score={lead.score} /></span>
            <span>{[lead.city, lead.country].filter(Boolean).join(", ")}</span>
            {lead.do_not_contact && <span className="rounded bg-rose-100 px-2 py-0.5 text-xs text-rose-700">Do not contact</span>}
          </div>
        </div>
        <form action={stageAct} className="flex gap-2">
          <select name="stage" defaultValue={lead.stage} className="input w-auto">
            {STAGES.map((s) => <option key={s}>{s}</option>)}
          </select>
          <button className="btn-secondary">Move</button>
        </form>
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-4 gap-2 sm:flex sm:flex-wrap">
        {phoneDigits && <a className="btn-secondary" href={`tel:+${phoneDigits}`}>📞 Call</a>}
        {phoneDigits && <a className="btn-secondary" target="_blank" rel="noreferrer" href={`https://wa.me/${phoneDigits}?text=${encodeURIComponent(waText)}`}>💬 WhatsApp</a>}
        {lead.email && <a className="btn-secondary" href={`mailto:${lead.email}`}>✉ Email</a>}
        {lead.linkedin_url && <a className="btn-secondary" target="_blank" rel="noreferrer" href={lead.linkedin_url}>in LinkedIn</a>}
        {lead.website && <a className="btn-secondary" target="_blank" rel="noreferrer" href={lead.website.startsWith("http") ? lead.website : `https://${lead.website}`}>🌐 Website</a>}
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {/* Log activity */}
          <section className="card p-4">
            <h2 className="mb-3 font-semibold">Log what happened</h2>
            <form action={logAct} className="grid gap-2 sm:grid-cols-4">
              <select name="type" className="input" defaultValue="call">
                <option value="call">Call</option><option value="whatsapp">WhatsApp</option>
                <option value="linkedin">LinkedIn</option><option value="meeting">Meeting</option><option value="note">Note</option>
              </select>
              <input name="body" className="input sm:col-span-3" placeholder="What was said / agreed" />
              <input name="next_action" className="input sm:col-span-2" placeholder="Next action (optional)" />
              <input name="next_action_date" type="date" className="input" />
              <button className="btn-primary">Save</button>
            </form>
          </section>

          {/* Timeline */}
          <section className="card p-4">
            <h2 className="mb-3 font-semibold">Timeline</h2>
            {activities.length === 0 && <p className="text-sm text-slate-500">No activity yet.</p>}
            <ol className="space-y-4">
              {activities.map((a) => (
                <li key={a.id} className="flex gap-3">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${ACT_DOT[a.type] ?? "bg-slate-300"}`} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap justify-between gap-2 text-sm">
                      <span className="font-medium">
                        {ACT_LABEL[a.type] ?? a.type}
                        {a.type === "email_sent" && (a.meta as { step?: number }).step ? ` (step ${(a.meta as { step?: number }).step})` : ""}
                        {a.subject && a.type !== "email_sent" && a.type !== "email_reply" ? `: ${a.subject}` : ""}
                      </span>
                      <span className="text-xs text-slate-500">
                        {new Date(a.created_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
                        {a.created_by ? ` · ${nameOf(a.created_by)}` : (a.type === "email_sent" ? " · auto" : "")}
                      </span>
                    </div>
                    {(a.type === "email_sent" || a.type === "email_reply") && a.subject && <div className="text-xs text-slate-600">{a.subject}</div>}
                    {a.body && (
                      <details className="text-sm text-slate-700" open={a.type === "email_reply"}>
                        <summary className="cursor-pointer truncate text-slate-600">{a.body.slice(0, 120)}</summary>
                        <pre className="mt-1 whitespace-pre-wrap font-sans">{a.body}</pre>
                      </details>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-5">
          {/* Details */}
          <section className="card space-y-1.5 p-4 text-sm">
            <h2 className="mb-2 font-semibold">Details</h2>
            {[
              ["Contact", [lead.contact_name, lead.title].filter(Boolean).join(", ")],
              ["Email", lead.email], ["Phone", lead.phone], ["Product", lead.product], ["Offer", lead.offer],
              ["Buyer type", lead.buyer_type], ["Source", lead.source], ["Current supplier", lead.current_supplier],
              ["Volume", lead.est_volume_containers ? `${lead.est_volume_containers} containers / yr` : ""],
              ["Owner", owner], ["Touches", String(lead.touches_sent)],
              ["Last contact", lead.last_contact_date ? `${fmtDate(lead.last_contact_date)} (${lead.last_channel ?? ""})` : ""],
              ["Next action", lead.next_action ? `${lead.next_action} ${lead.next_action_date ? "· " + fmtDate(lead.next_action_date) : ""}` : ""],
              ["Sample AWB", lead.sample_awb], ["Quote", lead.quote_value_usd ? usd(lead.quote_value_usd) : ""],
              ["Order", lead.order_value_usd ? usd(lead.order_value_usd) : ""],
            ].filter(([, v]) => v).map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3"><span className="text-slate-500">{k}</span><span className="text-right break-all">{v}</span></div>
            ))}
            {lead.notes && <p className="mt-2 whitespace-pre-wrap rounded-lg bg-slate-50 p-2 text-slate-700">{lead.notes}</p>}
          </section>

          {/* Email sequence */}
          <section className="card p-4 text-sm">
            <h2 className="mb-2 font-semibold">Email sequence</h2>
            <p>{seqLabel[lead.seq_status]}{lead.seq_step ? ` · ${lead.seq_step} of ${totalSteps} sent` : ""}</p>
            {lead.seq_status === "active" && lead.next_email_at && (
              <p className="text-slate-500">Next email: {new Date(lead.next_email_at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</p>
            )}
            {!lead.email && <p className="text-slate-500">Add an email address to use the sequence.</p>}
            {!mailConfigured() && <p className="mt-1 text-amber-700">The sending mailbox is not set up yet, so emails will wait.</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              {lead.email && !lead.do_not_contact && (lead.seq_status === "none" || lead.seq_status === "done" || lead.seq_status === "replied") &&
                <form action={seq("start")}><button className="btn-primary">{lead.seq_status === "none" ? "Start sequence" : "Restart sequence"}</button></form>}
              {lead.seq_status === "active" && <form action={seq("pause")}><button className="btn-secondary">Pause</button></form>}
              {lead.seq_status === "paused" && <form action={seq("resume")}><button className="btn-primary">Resume</button></form>}
              {(lead.seq_status === "active" || lead.seq_status === "paused") && <form action={seq("stop")}><button className="btn-secondary">Stop</button></form>}
            </div>
          </section>

          {lead.email && mailConfigured() && !lead.do_not_contact && (
            <section className="card p-4 text-sm">
              <details>
                <summary className="cursor-pointer font-semibold">Send a one-off email</summary>
                <form action={oneOff} className="mt-3 space-y-2">
                  <input name="subject" required className="input" placeholder="Subject" />
                  <textarea name="body" required rows={6} className="input" placeholder={`Hi ${lead.contact_name?.split(" ")[0] || "there"},`} />
                  <button className="btn-primary">Send to {lead.email}</button>
                </form>
              </details>
            </section>
          )}
        </div>
      </div>

      <section className="card p-4">
        <details open={sp.edit === "1"}>
          <summary className="cursor-pointer font-semibold">Edit lead</summary>
          <div className="mt-4">
            <LeadForm lead={lead} team={people} isAdmin={isAdmin} action={upd} submitLabel="Save changes" />
          </div>
        </details>
      </section>

      {isAdmin && (
        <form action={deleteLead.bind(null, id)}>
          <ConfirmButton message={`Delete ${lead.company} and its history?`} className="btn-danger">Delete lead</ConfirmButton>
        </form>
      )}
    </div>
  );
}
