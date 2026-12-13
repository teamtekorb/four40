"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createInboundLead, normaliseEnquiry } from "@/lib/inbound";

export async function submitQuote(fd: FormData) {
  if (fd.get("fax")) redirect("/quote?sent=1"); // spam trap
  const started = Number(fd.get("t") || 0);
  if (started && Date.now() - started < 3000) redirect("/quote?sent=1"); // filled by a bot in under 3 seconds
  const h = await headers();
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const admin = createAdminClient();
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("activities").select("id", { count: "exact", head: true })
    .eq("type", "enquiry").eq("meta->>ip", ip).gte("created_at", since);
  if ((count ?? 0) >= 5) redirect("/quote?error=Too many requests. Please email us instead.");
  try {
    await createInboundLead(admin, normaliseEnquiry(Object.fromEntries(fd)), "Quote page", { ip });
  } catch (e) {
    redirect(`/quote?error=${encodeURIComponent((e as Error).message)}`);
  }
  redirect("/quote?sent=1");
}
