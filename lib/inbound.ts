import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { MARKETS, OFFERS, PRODUCTS } from "./constants";
import { aiConfigured, extract } from "./ai";
import { createAdminClient } from "./supabase/admin";
import { mailConfigured, sendMail } from "./mail";
import { notifyUsers } from "./push";
import { domainOf } from "./web";

export type Enquiry = {
  company?: string | null;
  name?: string | null;
  email?: string | null;
  phone?: string | null;
  country?: string | null;
  city?: string | null;
  product?: string | null;
  offer?: string | null;
  quantity?: string | null;
  message?: string | null;
  website?: string | null;
};

const COUNTRY_ALIASES: Record<string, string> = { "united arab emirates": "UAE", ksa: "Saudi Arabia" };

const clean = (v: unknown, max = 300) => {
  const s = typeof v === "string" ? v.trim().slice(0, max) : "";
  return s || null;
};

export function normaliseEnquiry(raw: Record<string, unknown>): Enquiry {
  return {
    company: clean(raw.company, 200),
    name: clean(raw.name ?? raw.contact_name, 120),
    email: clean(raw.email, 200)?.toLowerCase() ?? null,
    phone: clean(raw.phone ?? raw.whatsapp, 60),
    country: clean(raw.country, 80),
    city: clean(raw.city, 80),
    product: clean(raw.product, 80),
    offer: OFFERS.find((o) => o === raw.offer) ?? null,
    quantity: clean(raw.quantity, 200),
    message: clean(raw.message, 4000),
    website: clean(raw.website, 200),
  };
}

/**
 * Creates a lead from a website form, an API call or an email enquiry.
 * If the email is already a lead, the enquiry is added to that lead's timeline instead.
 */
export async function createInboundLead(admin: SupabaseClient, e: Enquiry, source: string, meta: Record<string, unknown> = {}) {
  if (!e.company && !e.name) throw new Error("Company or name is required");
  if (!e.email && !e.phone) throw new Error("Email or phone is required");
  if (e.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e.email)) throw new Error("Invalid email");

  const body = [
    e.message,
    e.quantity ? `Quantity: ${e.quantity}` : null,
    e.product ? `Product: ${e.product}` : null,
    e.phone ? `Phone/WhatsApp: ${e.phone}` : null,
  ].filter(Boolean).join("\n");

  let leadId: string | null = null;
  let isNew = false;
  if (e.email) {
    const { data } = await admin.from("leads").select("id, stage").ilike("email", e.email).limit(1);
    if (data?.[0]) leadId = data[0].id;
  }
  if (!leadId) {
    const given = e.country ? (COUNTRY_ALIASES[e.country.toLowerCase()] ?? e.country) : null;
    const country = given ? (MARKETS.find((m) => m.toLowerCase() === given.toLowerCase()) ?? "Other") : null;
    const product = e.product ? (PRODUCTS.find((p) => e.product!.toLowerCase().includes(p.toLowerCase().split(" ")[0])) ?? null) : null;
    const { data, error } = await admin.from("leads").insert({
      company: e.company || e.name,
      contact_name: e.name,
      email: e.email,
      phone: e.phone,
      country,
      city: e.city,
      website: e.website,
      domain: domainOf(e.website),
      product,
      offer: e.offer,
      score: "A",
      source: "Inbound website",
      stage: "3 Replied",
      last_channel: source.includes("mail") ? "Email" : null,
      last_contact_date: new Date().toISOString().slice(0, 10),
      next_action: "Answer the enquiry",
      next_action_date: new Date().toISOString().slice(0, 10),
      notes: `${source}${country === "Other" && e.country ? ` · Country given: ${e.country}` : ""}`,
    }).select("id").single();
    if (error) throw new Error(error.message);
    leadId = data.id;
    isNew = true;
  } else {
    await admin.from("leads").update({ next_action: "Answer the new enquiry", next_action_date: new Date().toISOString().slice(0, 10), seq_status: "replied", next_email_at: null }).eq("id", leadId);
  }
  await admin.from("activities").insert({ lead_id: leadId, type: "enquiry", subject: `Enquiry via ${source}`, body, meta });

  const { data: admins } = await admin.from("profiles").select("id").eq("role", "admin");
  await notifyUsers(admin, (admins ?? []).map((a) => a.id as string), {
    title: `New enquiry: ${e.company || e.name}`,
    body: (e.message || e.quantity || e.product || "").slice(0, 140),
    url: `/leads/${leadId}`,
  });

  // Thank-you email, so the buyer knows it arrived.
  if (isNew && e.email && mailConfigured() && process.env.INBOUND_AUTO_REPLY !== "off") {
    await sendMail({
      to: e.email,
      subject: "We received your enquiry - Four40 Healthcare",
      text: `Dear ${e.name || "Sir/Madam"},\n\nThank you for your enquiry${e.product && e.product !== "Multiple" ? ` about ${e.product.toLowerCase()}` : ""}. Our export team will reply within one working day with prices and details.\n\nBest regards,\n${process.env.MAIL_FROM_NAME || "Four40 Healthcare Export Team"}`,
    }).catch(() => {});
  }
  return { leadId, isNew };
}

/** Handles a public quote form: spam checks, then creates the lead. Returns a message to show if it failed. */
export async function receiveQuoteForm(fd: FormData, ip: string, source: string): Promise<string | null> {
  if (fd.get("fax")) return null; // spam trap: pretend it worked
  const started = Number(fd.get("t") || 0);
  if (started && Date.now() - started < 3000) return null; // filled by a bot in under 3 seconds
  const admin = createAdminClient();
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("activities").select("id", { count: "exact", head: true })
    .eq("type", "enquiry").eq("meta->>ip", ip).gte("created_at", since);
  if ((count ?? 0) >= 5) return "Too many requests. Please email us instead.";
  try {
    await createInboundLead(admin, normaliseEnquiry(Object.fromEntries(fd)), source, { ip });
    return null;
  } catch (e) {
    return (e as Error).message;
  }
}

const Extracted = z.object({
  is_buying_enquiry: z.boolean().describe("True only if the sender wants to buy, import, distribute or get prices for hygiene products"),
  company: z.string().nullable(),
  name: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  country: z.string().nullable().describe("Country name in English"),
  city: z.string().nullable(),
  product: z.string().nullable().describe("Adult diapers, Baby diapers, Sanitary pads, Wet wipes or Multiple"),
  quantity: z.string().nullable(),
  summary: z.string().describe("One-line summary of what they want"),
});

/** Reads a pasted WhatsApp message or email and pulls out the buyer's details. */
export async function readEnquiry(text: string) {
  if (!aiConfigured()) return null;
  return extract(Extracted,
    "You read messages sent to an Indian manufacturer of adult diapers, baby diapers, sanitary pads and wet wipes. Extract the sender's details exactly as written. Use null when something is not in the message.",
    `Message:\n${text.slice(0, 6000)}`);
}
