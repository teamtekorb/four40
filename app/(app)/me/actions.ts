"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";

export async function updateMe(fd: FormData) {
  const { supabase, profile } = await requireUser();
  const full_name = String(fd.get("full_name") || "").trim();
  await supabase.from("profiles").update({ full_name: full_name || null }).eq("id", profile.id);
  const password = String(fd.get("password") || "");
  if (password) {
    if (password.length < 8) redirect("/me?error=Password must be at least 8 characters");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) redirect(`/me?error=${encodeURIComponent(error.message)}`);
  }
  revalidatePath("/", "layout");
  redirect("/me?ok=1");
}

export async function savePushSubscription(sub: { endpoint: string; keys: Record<string, string> }) {
  const { supabase, profile } = await requireUser();
  await supabase.from("push_subscriptions").delete().eq("endpoint", sub.endpoint);
  await supabase.from("push_subscriptions").insert({ user_id: profile.id, endpoint: sub.endpoint, subscription: sub });
}
