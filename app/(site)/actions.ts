"use server";
import { headers } from "next/headers";
import { receiveQuoteForm } from "@/lib/inbound";
import { clientIp } from "@/lib/web";

export type QuoteState = { ok?: boolean; error?: string };

export async function submitWebsiteQuote(_prev: QuoteState, form: FormData): Promise<QuoteState> {
  const products = form.getAll("products").map((p) => String(p).slice(0, 60)).slice(0, 12);
  const brand = String(form.get("brand") || "");
  const fd = new FormData();
  for (const k of ["fax", "t", "company", "name", "email", "phone", "country"]) fd.set(k, String(form.get(k) || ""));
  fd.set("quantity", String(form.get("volume") || ""));
  fd.set("product", products.length > 1 ? "Multiple" : products[0] ?? "");
  fd.set("offer", brand === "private" ? "Private label/OEM" : brand === "own" ? "Own brand" : "");
  fd.set("message", [
    String(form.get("message") || "").trim().slice(0, 3000),
    products.length > 1 ? `Products asked for: ${products.join(", ")}` : "",
    `Brand: ${brand === "private" ? "their own private label" : brand === "own" ? "Four40 brands" : "not sure yet"}`,
  ].filter(Boolean).join("\n"));
  const error = await receiveQuoteForm(fd, clientIp(await headers()), "Website");
  return error ? { error } : { ok: true };
}
