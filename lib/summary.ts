import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mailConfigured, sendMail } from "./mail";
import { aiConfigured, write } from "./ai";
import { getState, setState } from "./settings";
import { OPEN_STAGES } from "./constants";

const usd = (n: number) => "$" + Math.round(n).toLocaleString("en-US");

// India time, since the team works in IST.
function istNow() {
  return new Date(Date.now() + 5.5 * 3600_000);
}

/** Sends last week's numbers to every team member on Monday morning (after 8 AM IST), once a week. */
export async function weeklySummary(admin: SupabaseClient, opts: { force?: boolean } = {}) {
  if (!mailConfigured()) return { skipped: "mail not configured" };
  const now = istNow();
  const weekKey = new Date(now.getTime() - ((now.getUTCDay() + 6) % 7) * 86400000).toISOString().slice(0, 10);
  if (!opts.force) {
    if (now.getUTCDay() !== 1 || now.getUTCHours() < 8) return { skipped: "not Monday morning" };
    const st = await getState<{ week?: string }>(admin, "weekly_summary", {});
    if (st.week === weekKey) return { skipped: "already sent" };
  }
  await setState(admin, "weekly_summary", { week: weekKey });

  const since = new Date(Date.now() - 7 * 86400000).toISOString();
  const [{ data: leads }, { data: acts }, { data: team }, { data: runs }] = await Promise.all([
    admin.from("leads").select("id, company, country, stage, owner_id, created_at, source, next_action, next_action_date, quote_value_usd, order_value_usd, notes").limit(20000),
    admin.from("activities").select("lead_id, type, created_at, created_by").gte("created_at", since).limit(20000),
    admin.from("profiles").select("id, email, full_name, role"),
    admin.from("finder_runs").select("added").gte("started_at", since),
  ]);
  const L = leads ?? [];
  const A = acts ?? [];
  const c = (t: string) => A.filter((a) => a.type === t).length;
  const today = now.toISOString().slice(0, 10);
  const newLeads = L.filter((l) => l.created_at >= since);
  const overdue = L.filter((l) => OPEN_STAGES.includes(l.stage) && l.next_action_date && l.next_action_date < today);
  const hot = L.filter((l) => l.stage === "3 Replied").slice(0, 8);
  const won = L.filter((l) => l.stage === "6 Order won");
  const pipeline = L.filter((l) => l.stage === "5 Negotiation").reduce((s, l) => s + (l.quote_value_usd || 0), 0);
  const reached = new Set(A.filter((a) => a.type === "email_sent").map((a) => a.lead_id)).size;
  const replied = new Set(A.filter((a) => a.type === "email_reply").map((a) => a.lead_id)).size;

  const lines = [
    `Four40 export: week ending ${now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}`,
    "",
    "LAST 7 DAYS",
    `New leads: ${newLeads.length} (AI finder ${(runs ?? []).reduce((s, r) => s + (r.added || 0), 0)}, inbound ${c("enquiry")})`,
    `Emails sent: ${c("email_sent")} to ${reached} leads`,
    `Replies: ${c("email_reply")}${reached ? ` (${Math.round((replied / reached) * 100)}% reply rate)` : ""}`,
    `Calls / WhatsApp: ${c("call")} / ${c("whatsapp")}`,
    `Samples sent: ${c("sample")} · Quotes/PIs: ${c("quote")} · Orders won: ${c("order")}`,
    "",
    "PIPELINE NOW",
    `Open quotes: ${usd(pipeline)} · Orders won to date: ${usd(won.reduce((s, l) => s + (l.order_value_usd || 0), 0))} from ${won.length} customers`,
    `Overdue follow-ups: ${overdue.length}`,
    "",
    "WAITING FOR OUR ANSWER",
    ...(hot.length ? hot.map((l) => `- ${l.company} (${l.country ?? ""}): ${l.next_action ?? "reply"}`) : ["- none"]),
    "",
    "BY TEAM MEMBER (emails+calls+WhatsApp logged / samples / quotes)",
    ...(team ?? []).map((m) => {
      const mine = new Set(L.filter((l) => l.owner_id === m.id).map((l) => l.id));
      const ma = A.filter((a) => mine.has(a.lead_id));
      const touches = ma.filter((a) => ["email_sent", "call", "whatsapp", "linkedin", "meeting"].includes(a.type)).length;
      return `- ${m.full_name || m.email}: ${touches} / ${ma.filter((a) => a.type === "sample").length} / ${ma.filter((a) => a.type === "quote").length}`;
    }),
  ];

  if (aiConfigured()) {
    const tips = await write(
      "You are a sales manager for an Indian hygiene-products exporter. Given last week's numbers, write exactly three short, specific actions for this week (one line each, starting with '- '). No preamble.",
      lines.join("\n"),
    ).catch(() => "");
    if (tips) lines.push("", "THIS WEEK, FOCUS ON", tips);
  }
  lines.push("", `Open the app: ${process.env.APP_URL || ""}`);

  const to = (team ?? []).map((m) => m.email).filter(Boolean);
  for (const addr of to) {
    await sendMail({ to: addr, subject: `Weekly export report: ${c("email_reply")} replies, ${c("order")} orders`, text: lines.join("\n") }).catch(() => {});
  }
  return { sent: to.length };
}
