import "server-only";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { aiConfigured, extract, research, type AiUsage } from "./ai";
import { getCompanyProfile, getFinderConfig, getState, setState, type FinderConfig } from "./settings";
import { domainOf, scanCompanySite } from "./web";
import { BUYER_TYPES, MARKETS } from "./constants";
import { notifyUsers } from "./push";

const Candidate = z.object({
  company: z.string(),
  country: z.string().describe("One of the target countries"),
  city: z.string().nullable(),
  website: z.string().nullable().describe("Company website URL, or null if none was found"),
  buyer_type: z.string().describe("Importer/distributor, Wholesaler, Retail chain, Pharmacy chain, Hospital/clinic, E-commerce seller, NGO/UN/tender, or Trader (re-export)"),
  product: z.string().describe("Adult diapers, Baby diapers, Sanitary pads, Wet wipes, or Multiple"),
  email: z.string().nullable().describe("Only an email address actually seen on a web page; never guessed"),
  phone: z.string().nullable().describe("Only a phone number actually seen on a web page, with country code"),
  contact_name: z.string().nullable(),
  current_supplier: z.string().nullable().describe("Brands or origin countries they sell now, if seen"),
  score: z.enum(["A", "B", "C"]),
  fit_reason: z.string().describe("One or two sentences: what they do and why they fit"),
  evidence_url: z.string().nullable().describe("The page that shows they fit"),
  deadline: z.string().nullable().describe("For tenders or buying requests: closing date as YYYY-MM-DD, else null"),
});
const CandidateList = z.object({ leads: z.array(Candidate) });
type Cand = z.infer<typeof Candidate>;

const SCORING = `Score A: imports or distributes diapers, sanitary pads or wipes (HS 9619) today.
Score B: sells hygiene, pharmacy or FMCG goods and imports other products, so could add these lines.
Score C: retail only or unclear import activity.`;

type Target = { mode: FinderConfig["modes"][number]; country: string; product: string };

function nextTarget(cfg: FinderConfig, i: number): Target {
  const mode = cfg.modes[i % cfg.modes.length] ?? "directories";
  const country = cfg.markets[Math.floor(i / cfg.modes.length) % cfg.markets.length] ?? "UAE";
  const product = cfg.products[i % cfg.products.length] ?? "Adult diapers";
  return { mode, country, product };
}

function prompt(t: Target, n: number, exclude: string[]) {
  const ex = exclude.length ? `\nAlready in our CRM, do not return these: ${exclude.slice(0, 150).join("; ")}.` : "";
  if (t.mode === "tenders") {
    return `Find up to ${n} open or upcoming public tenders or procurement notices for ${t.product.toLowerCase()} or other disposable hygiene products (adult diapers, baby diapers, sanitary pads, wet wipes, incontinence products) that a manufacturer in India could bid on. Look at UNGM (ungm.org), UNICEF and UNHCR supply notices, and government tender portals in ${t.country} and nearby markets. For each, give the buying organisation as the company, its country, the tender page as evidence and website, the closing date, any contact email or phone printed in the notice, and score A if the item matches our products directly.${ex}`;
  }
  if (t.mode === "buyer_requests") {
    return `Find up to ${n} recent buying requests (RFQs posted in the last 3 months) from buyers in ${t.country} or nearby markets for ${t.product.toLowerCase()} on B2B portals such as go4worldbusiness, tradekey, ec21, exporthub, tradewheel, or alibaba RFQ pages. For each, give the buyer company (or the buyer's name if no company is shown), country, the request page as evidence, quantity in fit_reason, and any contact details printed publicly.${ex}`;
  }
  return `Find up to ${n} real companies in ${t.country} that import, distribute or wholesale ${t.product.toLowerCase()} or similar hygiene products (diapers, sanitary pads, wet wipes), or pharmacy and supermarket chains that buy them. Search business directories (chamber of commerce member lists, Yellow Pages, Kompass, local directories), company websites, and Google Maps style business listings. Prefer importers and distributors over shops. For each company, visit its website and copy the general or sales email and phone exactly as printed (info@, sales@, etc.). If no email is printed, leave it null. Name a buyer or procurement contact only if their name is published.${ex}`;
}

async function verify(c: Cand) {
  const out = { ...c, email_verified: false, site_ok: false };
  if (!c.website || /go4worldbusiness|tradekey|ec21|exporthub|tradewheel|alibaba|ungm\.org/i.test(c.website)) {
    // Portal or tender listing: keep contact details only if the listing itself was the evidence.
    out.email = c.email && c.evidence_url ? c.email : null;
    return out;
  }
  const site = await scanCompanySite(c.website).catch(() => ({ reachable: false, text: "", emails: [] as string[] }));
  out.site_ok = site.reachable;
  if (c.email && site.emails.includes(c.email.toLowerCase())) {
    out.email_verified = true;
  } else {
    // Never keep an address we could not see. Use one printed on their own site if there is one.
    const dom = domainOf(c.website);
    const own = site.emails.find((e) => dom && e.endsWith("@" + dom)) ?? site.emails[0] ?? null;
    out.email = own;
    out.email_verified = Boolean(own);
  }
  return out;
}

export async function runFinder(admin: SupabaseClient, opts: { manual?: boolean } = {}) {
  if (!aiConfigured()) return { skipped: "ANTHROPIC_API_KEY not set" };
  const cfg = await getFinderConfig(admin);
  if (!cfg.enabled && !opts.manual) return { skipped: "finder turned off" };

  const st = await getState<{ index?: number; lastDay?: string }>(admin, "finder_state", {});
  const today = new Date().toISOString().slice(0, 10);
  if (!opts.manual && st.lastDay === today) return { skipped: "already ran today" };
  const index = st.index ?? 0;
  const target = nextTarget(cfg, index);
  await setState(admin, "finder_state", { index: index + 1, lastDay: today });

  const { data: run } = await admin.from("finder_runs").insert({
    target: `${target.mode} · ${target.country} · ${target.product}`, status: "running",
  }).select("id").single();

  const usage: AiUsage = { input: 0, output: 0, searches: 0 };
  try {
    const { data: existing } = await admin.from("leads").select("company, country, email, domain").limit(20000);
    const known = existing ?? [];
    const exclude = known.filter((l) => l.country === target.country).map((l) => l.company as string);

    const profile = await getCompanyProfile(admin);
    const system = `You research export buyers for this manufacturer:\n${profile}\n\nReport only real organisations you found on the web, with the URL where you found them. Never invent or guess contact details.`;
    const found = await research(system, prompt(target, cfg.perRun, exclude), { maxSearches: 8 });
    usage.input += found.usage.input; usage.output += found.usage.output; usage.searches += found.usage.searches;
    if (!found.text) throw new Error("No research result");

    const parsed = await extract(CandidateList, `Convert research notes into structured leads. ${SCORING} Use null for anything not stated in the notes. Never make up an email or phone.`,
      `Target country: ${target.country}. Product: ${target.product}. Search type: ${target.mode}.\n\nResearch notes:\n${found.text}`);
    const cands = (parsed?.leads ?? []).slice(0, cfg.perRun + 4);

    const checked = await Promise.all(cands.map(verify));
    const seen = {
      email: new Set(known.map((l) => (l.email || "").toLowerCase()).filter(Boolean)),
      domain: new Set(known.map((l) => l.domain).filter(Boolean)),
      name: new Set(known.map((l) => `${String(l.company).toLowerCase()}|${String(l.country || "").toLowerCase()}`)),
    };

    const rows = [];
    let skipped = 0;
    for (const c of checked) {
      const dom = c.site_ok ? domainOf(c.website) : null;
      const key = `${c.company.toLowerCase()}|${c.country.toLowerCase()}`;
      if ((c.email && seen.email.has(c.email)) || (dom && seen.domain.has(dom)) || seen.name.has(key)) { skipped++; continue; }
      if (c.website && !c.site_ok && target.mode === "directories") { skipped++; continue; } // dead or made-up site
      if (c.email) seen.email.add(c.email);
      if (dom) seen.domain.add(dom);
      seen.name.add(key);
      const isTender = target.mode === "tenders";
      const deadline = c.deadline && /^\d{4}-\d{2}-\d{2}$/.test(c.deadline) ? c.deadline : null;
      const actionDate = deadline ? new Date(new Date(deadline).getTime() - 5 * 86400000).toISOString().slice(0, 10) : today;
      const autoStart = Boolean(c.email) && !isTender &&
        ((cfg.autoStart === "A" && c.score === "A") || (cfg.autoStart === "AB" && c.score !== "C"));
      rows.push({
        company: c.company.slice(0, 200),
        country: MARKETS.includes(c.country) ? c.country : (MARKETS.find((m) => c.country.toLowerCase().includes(m.toLowerCase())) ?? "Other"),
        city: c.city,
        website: c.website,
        domain: dom,
        buyer_type: isTender ? "NGO/UN/tender" : (BUYER_TYPES.includes(c.buyer_type) ? c.buyer_type : "Importer/distributor"),
        offer: isTender ? "Tender/institutional" : null,
        score: c.score,
        source: isTender ? "Tender portal" : target.mode === "buyer_requests" ? "B2B portal RFQ" : "Google/Maps",
        product: c.product,
        contact_name: c.contact_name,
        email: c.email,
        phone: c.phone,
        current_supplier: c.current_supplier,
        source_url: c.evidence_url,
        notes: `AI lead finder: ${c.fit_reason}${c.evidence_url ? `\nSource: ${c.evidence_url}` : ""}${deadline ? `\nCloses: ${deadline}` : ""}${c.email && !c.email_verified ? "\nEmail taken from the listing, not the company site." : ""}`,
        next_action: isTender ? "Prepare tender bid" : c.email ? (autoStart ? "Auto email sequence started" : "Review and start email sequence") : "Find email or WhatsApp, then contact",
        next_action_date: actionDate,
        seq_status: autoStart ? "active" : "none",
        next_email_at: autoStart ? new Date().toISOString() : null,
      });
    }
    if (rows.length) {
      const { error } = await admin.from("leads").insert(rows);
      if (error) throw new Error(error.message);
    }
    await admin.from("finder_runs").update({
      status: "done", found: cands.length, added: rows.length, skipped,
      input_tokens: usage.input, output_tokens: usage.output, searches: usage.searches, finished_at: new Date().toISOString(),
    }).eq("id", run?.id);

    if (rows.length) {
      const { data: admins } = await admin.from("profiles").select("id").eq("role", "admin");
      await notifyUsers(admin, (admins ?? []).map((a) => a.id as string), {
        title: `${rows.length} new leads found`,
        body: `${target.country} · ${target.product}: ${rows.slice(0, 3).map((r) => r.company).join(", ")}`,
        url: "/leads?source=ai",
      });
    }
    return { target, found: cands.length, added: rows.length, skipped, usage };
  } catch (e) {
    await admin.from("finder_runs").update({
      status: "error", error: (e as Error).message.slice(0, 500),
      input_tokens: usage.input, output_tokens: usage.output, searches: usage.searches, finished_at: new Date().toISOString(),
    }).eq("id", run?.id);
    return { target, error: (e as Error).message };
  }
}
