"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireUser } from "@/lib/auth";
import { mailConfigured, sendMail } from "@/lib/mail";
import { mergeFields } from "@/lib/merge";

export async function saveTemplate(id: string | null, fd: FormData) {
  const { supabase } = await requireAdmin();
  const row = {
    step: Number(fd.get("step")),
    delay_days: Number(fd.get("delay_days") || 0),
    subject: String(fd.get("subject") || "").trim(),
    body: String(fd.get("body") || "").trim(),
    active: fd.get("active") === "on",
    updated_at: new Date().toISOString(),
  };
  if (!row.subject || !row.body || !row.step) return;
  if (id) await supabase.from("email_templates").update(row).eq("id", id);
  else await supabase.from("email_templates").insert(row);
  revalidatePath("/templates");
}

export async function deleteTemplate(id: string) {
  const { supabase } = await requireAdmin();
  await supabase.from("email_templates").delete().eq("id", id);
  revalidatePath("/templates");
}

// Sends the template to the signed-in user's own address with sample lead details.
export async function testTemplate(id: string) {
  const { supabase, profile } = await requireUser();
  if (!mailConfigured()) return;
  const { data: t } = await supabase.from("email_templates").select("*").eq("id", id).single();
  if (!t) return;
  const sample = { company: "Gulf Care Trading LLC", contact_name: "Ahmed Khan", country: "UAE", city: "Dubai", product: "Adult diapers" };
  const sender = profile.full_name || "Export Team";
  await sendMail({ to: profile.email, subject: "[TEST] " + mergeFields(t.subject, sample, sender), text: mergeFields(t.body, sample, sender) });
}
