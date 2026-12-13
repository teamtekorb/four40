import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { aiConfigured } from "@/lib/ai";
import { readEnquiry } from "@/lib/inbound";
import { MARKETS, PRODUCTS } from "@/lib/constants";
import { LeadForm } from "@/components/LeadForm";
import { PageHeader } from "@/components/ui";
import { createLead } from "../actions";
import type { Lead, Profile } from "@/lib/types";

// Add a lead from a WhatsApp message or email: paste it (or share it from the phone) and the
// details are filled in for you.
export default async function QuickAdd({ searchParams }: { searchParams: Promise<{ text?: string; title?: string; url?: string; channel?: string }> }) {
  const { supabase, profile } = await requireUser();
  const sp = await searchParams;
  const text = [sp.title, sp.text, sp.url].filter(Boolean).join("\n").trim();
  const channel = sp.channel === "Email" ? "Email" : "WhatsApp";
  const { data: team } = await supabase.from("profiles").select("*").order("full_name");

  let prefill: Partial<Lead> | null = null;
  let aiNote = "";
  if (text) {
    const info = aiConfigured() ? await readEnquiry(text).catch(() => null) : null;
    const phoneInText = text.match(/\+?\d[\d\s-]{7,}\d/)?.[0] ?? null;
    const emailInText = text.match(/[\w.+-]+@[\w-]+\.[\w.]+/)?.[0]?.toLowerCase() ?? null;
    prefill = {
      company: info?.company || info?.name || "",
      contact_name: info?.name ?? null,
      email: info?.email || emailInText,
      phone: info?.phone || phoneInText,
      country: info?.country ? (MARKETS.find((m) => m.toLowerCase() === info.country!.toLowerCase()) ?? "Other") : null,
      city: info?.city ?? null,
      product: info?.product ? (PRODUCTS.find((p) => p.toLowerCase() === info.product!.toLowerCase()) ?? null) : null,
      source: "Inbound website",
      stage: "3 Replied",
      score: "A",
      last_channel: channel,
      next_action: "Answer the enquiry",
      next_action_date: new Date().toISOString().slice(0, 10),
      notes: info?.summary ? `${info.summary}${info.quantity ? ` · Quantity: ${info.quantity}` : ""}` : null,
    };
    aiNote = info ? "Details filled in from the message. Check them, then save." : aiConfigured() ? "Could not read details from the message; fill them in below." : "Fill in the details below (AI reading is not set up).";
  }

  return (
    <div className="max-w-3xl space-y-4">
      <PageHeader title="Add from WhatsApp or email" />
      <form className="card space-y-2 p-4" action="/leads/quick">
        <label className="label" htmlFor="text">Paste the buyer&apos;s message</label>
        <textarea id="text" name="text" rows={5} defaultValue={text} className="input" placeholder="Hello, we are Al Noor Trading in Dubai. Please send price for adult diapers M and L, 1x40ft…" />
        <div className="flex flex-wrap items-center gap-2">
          <select name="channel" defaultValue={channel} className="input w-auto"><option>WhatsApp</option><option>Email</option></select>
          <button className="btn-primary">Read message</button>
          <span className="text-xs text-slate-500">On Android, you can also share a WhatsApp message straight to the installed app.</span>
        </div>
      </form>
      {prefill && (
        <div className="card p-4 md:p-6">
          <p className="mb-4 text-sm text-slate-600">{aiNote}</p>
          <LeadForm lead={prefill} team={(team ?? []) as Profile[]} isAdmin={profile.role === "admin"} action={createLead}
            submitLabel="Save lead" isNew hidden={{ enquiry_text: text.slice(0, 5000), enquiry_channel: channel }} />
        </div>
      )}
      {!prefill && <p className="text-sm text-slate-500">Or <Link className="underline" href="/leads/new">add a lead by hand</Link>.</p>}
    </div>
  );
}
