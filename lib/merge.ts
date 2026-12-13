import type { Lead } from "./types";

// Fills {{placeholders}} in templates with the lead's details.
export function mergeFields(text: string, lead: Partial<Lead>, senderName: string) {
  const first = (lead.contact_name || "").trim().split(/\s+/)[0];
  const values: Record<string, string> = {
    first_name: first || "there",
    contact_name: lead.contact_name || "",
    company: lead.company || "your company",
    country: lead.country || "your market",
    city: lead.city || lead.country || "your city",
    product: (lead.product && lead.product !== "Multiple" ? lead.product.toLowerCase() : "hygiene products"),
    offer: lead.offer || "",
    current_supplier: lead.current_supplier || "your current supplier",
    sender_name: senderName,
    ai_opener: lead.ai_opener || "",
  };
  return text
    .replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) => values[key] ?? "")
    .replace(/\n{3,}/g, "\n\n");
}

export const MERGE_FIELDS = [
  "first_name", "contact_name", "company", "country", "city",
  "product", "offer", "current_supplier", "sender_name", "ai_opener",
];
