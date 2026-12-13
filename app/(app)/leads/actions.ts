"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { mailConfigured, sendMail } from "@/lib/mail";
import { STAGES } from "@/lib/constants";
import type { Lead } from "@/lib/types";
import { domainOf } from "@/lib/web";
import { aiConfigured, write } from "@/lib/ai";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCompanyProfile } from "@/lib/settings";

const TEXT_FIELDS = [
  "company", "country", "city", "website", "buyer_type", "score", "source", "product", "offer",
  "contact_name", "title", "email", "phone", "linkedin_url", "current_supplier", "stage",
  "last_channel", "next_action", "next_action_date", "last_contact_date", "sample_awb", "notes", "owner_id",
] as const;
const NUM_FIELDS = ["est_volume_containers", "quote_value_usd", "order_value_usd"] as const;

function leadFromForm(fd: FormData) {
  const out: Record<string, string | number | boolean | null> = {};
  for (const f of TEXT_FIELDS) {
    if (!fd.has(f)) continue;
    const v = String(fd.get(f) ?? "").trim();
    out[f] = v === "" ? null : f === "email" ? v.toLowerCase() : v;
  }
  for (const f of NUM_FIELDS) {
    if (!fd.has(f)) continue;
    const v = String(fd.get(f) ?? "").replace(/[$,\s]/g, "");
    out[f] = v === "" || isNaN(Number(v)) ? null : Number(v);
  }
  if (fd.has("do_not_contact_present")) out.do_not_contact = fd.get("do_not_contact") === "on";
  if ("stage" in out && !out.stage) delete out.stage;
  return out as Partial<Lead> & Record<string, unknown>;
}

// Logs sample/quote/order milestones so the dashboard can count them by date.
const STAGE_ACTIVITY: Record<string, string> = {
  "4 Sample sent": "sample", "5 Negotiation": "quote", "6 Order won": "order",
};

export async function createLead(fd: FormData) {
  const { supabase, profile } = await requireUser();
  const data = leadFromForm(fd);
  if (!data.company) throw new Error("Company is required");
  if (!("owner_id" in data) || !data.owner_id) data.owner_id = profile.id;
  if (data.email) {
    const { data: dup } = await supabase.from("leads").select("id, code").ilike("email", String(data.email)).limit(1);
    if (dup?.length) redirect(`/leads/${dup[0].id}?dup=1`);
  }
  if (data.website) data.domain = domainOf(String(data.website));
  const { data: lead, error } = await supabase.from("leads").insert(data).select("id").single();
  if (error) throw new Error(error.message);
  const enquiry = String(fd.get("enquiry_text") || "").trim();
  if (enquiry) {
    await supabase.from("activities").insert({
      lead_id: lead.id, type: "enquiry", subject: `Enquiry via ${fd.get("enquiry_channel") || "WhatsApp"}`, body: enquiry.slice(0, 5000), created_by: profile.id,
    });
  }
  if (fd.get("start_sequence") === "on" && data.email) {
    await supabase.from("leads").update({ seq_status: "active", seq_step: 0, next_email_at: new Date().toISOString() }).eq("id", lead.id);
  }
  revalidatePath("/leads");
  redirect(`/leads/${lead.id}`);
}

export async function updateLead(id: string, fd: FormData) {
  const { supabase, profile } = await requireUser();
  const data = leadFromForm(fd);
  const { data: before } = await supabase.from("leads").select("stage").eq("id", id).single();
  if ("website" in data) data.domain = domainOf(data.website ? String(data.website) : null);
  const { error } = await supabase.from("leads").update(data).eq("id", id);
  if (error) throw new Error(error.message);
  if (before && data.stage && data.stage !== before.stage) await logStage(id, before.stage, String(data.stage), profile.id);
  revalidatePath(`/leads/${id}`);
  redirect(`/leads/${id}`);
}

async function logStage(id: string, from: string, to: string, userId: string) {
  const { supabase } = await requireUser();
  const rows: Record<string, unknown>[] = [
    { lead_id: id, type: "stage_change", subject: `${from} → ${to}`, created_by: userId },
  ];
  if (STAGE_ACTIVITY[to]) rows.push({ lead_id: id, type: STAGE_ACTIVITY[to], subject: to, created_by: userId });
  await supabase.from("activities").insert(rows);
  // A lead that moves forward by hand should stop receiving cold follow-ups.
  if (!["1 New", "2 Contacted"].includes(to)) {
    await supabase.from("leads").update({ seq_status: "done", next_email_at: null }).eq("id", id).eq("seq_status", "active");
  }
}

export async function setStage(id: string, fd: FormData) {
  const { supabase, profile } = await requireUser();
  const stage = String(fd.get("stage"));
  if (!(STAGES as readonly string[]).includes(stage)) return;
  const { data: before } = await supabase.from("leads").select("stage").eq("id", id).single();
  if (!before || before.stage === stage) return;
  await supabase.from("leads").update({ stage }).eq("id", id);
  await logStage(id, before.stage, stage, profile.id);
  revalidatePath(`/leads/${id}`);
}

export async function logActivity(id: string, fd: FormData) {
  const { supabase, profile } = await requireUser();
  const type = String(fd.get("type") || "note");
  const body = String(fd.get("body") || "").trim();
  const nextAction = String(fd.get("next_action") || "").trim();
  const nextDate = String(fd.get("next_action_date") || "").trim();
  await supabase.from("activities").insert({ lead_id: id, type, body, created_by: profile.id });

  const channel: Record<string, string> = { call: "Call", whatsapp: "WhatsApp", linkedin: "LinkedIn", meeting: "Meeting" };
  const { data: lead } = await supabase.from("leads").select("touches_sent, stage").eq("id", id).single();
  const patch: Record<string, unknown> = {};
  if (channel[type]) {
    patch.last_channel = channel[type];
    patch.last_contact_date = new Date().toISOString().slice(0, 10);
    patch.touches_sent = (lead?.touches_sent ?? 0) + 1;
    if (lead?.stage === "1 New") patch.stage = "2 Contacted";
  }
  if (nextAction) patch.next_action = nextAction;
  if (nextDate) patch.next_action_date = nextDate;
  if (Object.keys(patch).length) await supabase.from("leads").update(patch).eq("id", id);
  revalidatePath(`/leads/${id}`);
}

export async function sequenceAction(id: string, action: "start" | "pause" | "resume" | "stop") {
  const { supabase } = await requireUser();
  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).single<Lead>();
  if (!lead) return;
  const now = new Date().toISOString();
  const patch: Partial<Lead> =
    action === "start" ? { seq_status: "active", seq_step: 0, seq_thread_id: null, next_email_at: now }
    : action === "resume" ? { seq_status: "active", next_email_at: now }
    : action === "pause" ? { seq_status: "paused" }
    : { seq_status: "done", next_email_at: null };
  if ((action === "start" || action === "resume") && (!lead.email || lead.do_not_contact)) return;
  await supabase.from("leads").update(patch).eq("id", id);
  revalidatePath(`/leads/${id}`);
}

export async function sendOneOff(id: string, fd: FormData) {
  const { supabase, profile } = await requireUser();
  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).single<Lead>();
  if (!lead?.email || !mailConfigured()) return;
  const subject = String(fd.get("subject") || "").trim();
  const body = String(fd.get("body") || "").trim();
  if (!subject || !body) return;
  const { messageId } = await sendMail({ to: lead.email, subject, text: body });
  await supabase.from("activities").insert({
    lead_id: id, type: "email_sent", subject, body, created_by: profile.id, meta: { message_id: messageId, manual: true },
  });
  await supabase.from("leads").update({
    touches_sent: lead.touches_sent + 1,
    last_contact_date: new Date().toISOString().slice(0, 10),
    last_channel: "Email",
    stage: lead.stage === "1 New" ? "2 Contacted" : lead.stage,
  }).eq("id", id);
  revalidatePath(`/leads/${id}`);
}

export async function deleteLead(id: string) {
  const { supabase } = await requireUser();
  await supabase.from("leads").delete().eq("id", id);
  revalidatePath("/leads");
  redirect("/leads");
}

// Bulk actions from the leads list.
export async function bulkLeads(fd: FormData) {
  const { supabase, profile } = await requireUser();
  const ids = fd.getAll("ids").map(String).filter(Boolean);
  const action = String(fd.get("bulk") || "");
  if (!ids.length) return;
  if (action === "start") {
    await supabase.from("leads")
      .update({ seq_status: "active", seq_step: 0, seq_thread_id: null, next_email_at: new Date().toISOString() })
      .in("id", ids).eq("seq_status", "none").eq("do_not_contact", false).not("email", "is", null);
  } else if (action.startsWith("owner:")) {
    const owner = action.slice(6) || null;
    if (profile.role === "admin") await supabase.from("leads").update({ owner_id: owner }).in("id", ids);
  } else if (action.startsWith("stage:")) {
    await supabase.from("leads").update({ stage: action.slice(6) }).in("id", ids);
  }
  revalidatePath("/leads");
}

export type ImportRow = Record<string, string | number | null>;

export async function importLeads(rows: ImportRow[]) {
  const { supabase, profile } = await requireUser();
  const { data: existing } = await supabase.from("leads").select("email, company, country");
  const seen = new Set<string>();
  for (const e of existing ?? []) {
    if (e.email) seen.add(String(e.email).toLowerCase());
    seen.add(`${String(e.company).toLowerCase()}|${String(e.country ?? "").toLowerCase()}`);
  }
  const fresh: ImportRow[] = [];
  let skipped = 0;
  for (const r of rows) {
    if (!r.company) { skipped++; continue; }
    const email = r.email ? String(r.email).toLowerCase() : "";
    const key = `${String(r.company).toLowerCase()}|${String(r.country ?? "").toLowerCase()}`;
    if ((email && seen.has(email)) || seen.has(key)) { skipped++; continue; }
    if (email) seen.add(email);
    seen.add(key);
    fresh.push({ ...r, email: email || null, owner_id: (r.owner_id as string) || profile.id });
  }
  for (let i = 0; i < fresh.length; i += 200) {
    const { error } = await supabase.from("leads").insert(fresh.slice(i, i + 200));
    if (error) return { added: i, skipped, error: error.message };
  }
  revalidatePath("/leads");
  return { added: fresh.length, skipped };
}

// Writes a reply for the lead's latest message, for the person to edit and send.
export async function draftReply(id: string): Promise<{ subject: string; body: string; error?: string }> {
  const { supabase, profile } = await requireUser();
  if (!aiConfigured()) return { subject: "", body: "", error: "AI is not set up (ANTHROPIC_API_KEY missing)." };
  const { data: lead } = await supabase.from("leads").select("*").eq("id", id).single<Lead>();
  if (!lead) return { subject: "", body: "", error: "Lead not found" };
  const { data: acts } = await supabase.from("activities").select("type, subject, body, created_at")
    .eq("lead_id", id).order("created_at", { ascending: false }).limit(12);
  const history = (acts ?? []).reverse().map((a) => `[${a.created_at.slice(0, 10)} ${a.type}] ${a.subject ?? ""}\n${(a.body ?? "").slice(0, 1500)}`).join("\n\n");
  const companyProfile = await getCompanyProfile(createAdminClient());
  const lastIn = (acts ?? []).find((a) => a.type === "email_reply" || a.type === "enquiry");
  const text = await write(
    `You are ${profile.full_name || "the export manager"} at this manufacturer:\n${companyProfile}\n\nDraft a short, warm, professional email reply to the buyer's latest message. Answer what they asked using only facts from the company profile; where a fact (price, MOQ, certificate) is missing, write [ADD: ...] so the sender fills it in. Propose one clear next step (samples, price list, call). Output the subject on the first line as "Subject: ..." then a blank line, then the body, signed with the sender's name.`,
    `Lead: ${lead.company}, ${lead.country ?? ""}. Contact: ${lead.contact_name ?? ""}. Product: ${lead.product ?? ""}. Stage: ${lead.stage}.\n\nHistory (oldest first):\n${history}`,
  );
  const m = text.match(/^Subject:\s*(.+)\n+([\s\S]*)$/i);
  const fallbackSubject = lastIn?.subject ? `Re: ${lastIn.subject.replace(/^Re:\s*/i, "")}` : `Four40 Healthcare: ${lead.product ?? "your enquiry"}`;
  return m ? { subject: m[1].trim(), body: m[2].trim() } : { subject: fallbackSubject, body: text };
}
