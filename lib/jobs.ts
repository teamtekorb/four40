import "server-only";
import { ImapFlow } from "imapflow";
import { simpleParser } from "mailparser";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sendMail, mailConfigured } from "./mail";
import { mergeFields } from "./merge";
import { notifyUsers } from "./push";
import type { EmailTemplate, Lead } from "./types";

const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86400000);

// ---------- 1. Send due sequence emails ----------
export async function sendDueEmails(admin: SupabaseClient) {
  if (!mailConfigured()) return { sent: 0, skipped: "mail not configured" };

  const limit = Number(process.env.DAILY_SEND_LIMIT || 40);
  const startOfDay = new Date();
  startOfDay.setUTCHours(0, 0, 0, 0);
  const { count: sentToday } = await admin
    .from("activities")
    .select("id", { count: "exact", head: true })
    .eq("type", "email_sent")
    .gte("created_at", startOfDay.toISOString());
  const room = Math.max(0, limit - (sentToday ?? 0));
  if (room === 0) return { sent: 0, skipped: "daily limit reached" };

  const { data: templates } = await admin
    .from("email_templates").select("*").eq("active", true).order("step");
  const steps = (templates ?? []) as EmailTemplate[];
  if (steps.length === 0) return { sent: 0, skipped: "no templates" };

  const { data: due } = await admin
    .from("leads")
    .select("*")
    .eq("seq_status", "active")
    .eq("do_not_contact", false)
    .not("email", "is", null)
    .lte("next_email_at", new Date().toISOString())
    .order("next_email_at")
    .limit(room);

  const senderDefault = process.env.SENDER_NAME || "Export Team";
  const ownerNames = new Map<string, string>();
  const { data: profiles } = await admin.from("profiles").select("id, full_name");
  for (const p of profiles ?? []) if (p.full_name) ownerNames.set(p.id, p.full_name);

  let sent = 0;
  const errors: string[] = [];
  for (const lead of (due ?? []) as Lead[]) {
    const tpl = steps.find((t) => t.step > lead.seq_step);
    if (!tpl) {
      await admin.from("leads").update({ seq_status: "done", next_email_at: null }).eq("id", lead.id);
      continue;
    }
    const sender = (lead.owner_id && ownerNames.get(lead.owner_id)) || senderDefault;
    const subject = mergeFields(tpl.subject, lead, sender);
    const body = mergeFields(tpl.body, lead, sender) +
      "\n\n--\nIf you'd rather not hear from us, reply \"unsubscribe\".";
    try {
      const { messageId } = await sendMail({
        to: lead.email!,
        subject,
        text: body,
        inReplyTo: lead.seq_thread_id,
      });
      const next = steps.find((t) => t.step > tpl.step);
      const now = new Date();
      await admin.from("leads").update({
        seq_step: tpl.step,
        seq_thread_id: lead.seq_thread_id || messageId,
        seq_status: next ? "active" : "done",
        next_email_at: next ? addDays(now, Math.max(1, next.delay_days - tpl.delay_days)).toISOString() : null,
        touches_sent: lead.touches_sent + 1,
        last_contact_date: today(),
        last_channel: "Email",
        stage: lead.stage === "1 New" ? "2 Contacted" : lead.stage,
        next_action: next ? `Auto follow-up email ${next.step}` : "Sequence finished: call or WhatsApp",
        next_action_date: next
          ? addDays(now, Math.max(1, next.delay_days - tpl.delay_days)).toISOString().slice(0, 10)
          : addDays(now, 2).toISOString().slice(0, 10),
      }).eq("id", lead.id);
      await admin.from("activities").insert({
        lead_id: lead.id, type: "email_sent", subject, body,
        meta: { step: tpl.step, message_id: messageId, auto: true },
      });
      sent++;
    } catch (e) {
      errors.push(`${lead.code}: ${(e as Error).message}`);
    }
  }
  return { sent, errors };
}

// ---------- 2. Detect replies in the inbox ----------
const OPT_OUT = /\b(unsubscribe|remove me|stop emailing|not interested)\b/i;

export async function checkReplies(admin: SupabaseClient) {
  if (!mailConfigured()) return { replies: 0, skipped: "mail not configured" };

  const { data: state } = await admin.from("app_state").select("value").eq("key", "imap").maybeSingle();
  const lastUid: number = state?.value?.lastUid ?? 0;
  const uidValidity: string | undefined = state?.value?.uidValidity;

  const client = new ImapFlow({
    host: process.env.IMAP_HOST || "imap.gmail.com",
    port: 993,
    secure: true,
    auth: { user: process.env.MAIL_USER!, pass: process.env.MAIL_PASS! },
    logger: false,
  });
  await client.connect();
  let found = 0;
  let maxUid = lastUid;
  try {
    const lock = await client.getMailboxLock("INBOX");
    try {
      const mb = client.mailbox;
      const validity = mb && typeof mb === "object" ? String(mb.uidValidity) : "";
      let fromUid = validity === uidValidity ? lastUid + 1 : 0;
      // First run (or mailbox reset): only look at the last 7 days.
      const range = fromUid > 0 ? { uid: `${fromUid}:*` } : { since: addDays(new Date(), -7) };
      if (fromUid === 0) fromUid = 1;

      const messages: { uid: number; source: Buffer }[] = [];
      for await (const msg of client.fetch(range, { uid: true, source: true }, { uid: true })) {
        if (msg.uid < fromUid || !msg.source) continue;
        messages.push({ uid: msg.uid, source: msg.source });
      }

      for (const m of messages) {
        maxUid = Math.max(maxUid, m.uid);
        const parsed = await simpleParser(m.source);
        const from = parsed.from?.value?.[0]?.address?.toLowerCase();
        if (!from || from === process.env.MAIL_USER?.toLowerCase()) continue;

        const { data: leads } = await admin.from("leads").select("*").ilike("email", from).limit(1);
        const lead = leads?.[0] as Lead | undefined;
        if (!lead) continue;

        const messageId = parsed.messageId || `uid-${m.uid}`;
        const { count: dup } = await admin.from("activities").select("id", { count: "exact", head: true })
          .eq("lead_id", lead.id).eq("type", "email_reply").eq("meta->>message_id", messageId);
        if (dup) continue;

        const text = (parsed.text || "").split(/\nOn .+wrote:\n/)[0].trim().slice(0, 4000);
        const optOut = OPT_OUT.test(text.slice(0, 500));
        await admin.from("activities").insert({
          lead_id: lead.id, type: "email_reply",
          subject: parsed.subject || "(no subject)", body: text,
          meta: { message_id: messageId, opt_out: optOut },
        });
        await admin.from("leads").update({
          seq_status: "replied",
          next_email_at: null,
          do_not_contact: optOut || lead.do_not_contact,
          stage: optOut ? "Lost" : (["1 New", "2 Contacted"].includes(lead.stage) ? "3 Replied" : lead.stage),
          last_contact_date: today(),
          last_channel: "Email",
          next_action: optOut ? "Opted out" : "Answer the reply",
          next_action_date: optOut ? null : today(),
        }).eq("id", lead.id);
        found++;

        if (!optOut) {
          const { data: admins } = await admin.from("profiles").select("id").eq("role", "admin");
          const ids = new Set((admins ?? []).map((a) => a.id as string));
          if (lead.owner_id) ids.add(lead.owner_id);
          await notifyUsers(admin, [...ids], {
            title: `Reply from ${lead.company}`,
            body: text.slice(0, 140) || parsed.subject || "New reply",
            url: `/leads/${lead.id}`,
          });
        }
      }
      await admin.from("app_state").upsert({
        key: "imap",
        value: { lastUid: maxUid, uidValidity: validity },
        updated_at: new Date().toISOString(),
      });
    } finally {
      lock.release();
    }
  } finally {
    await client.logout().catch(() => {});
  }
  return { replies: found };
}
