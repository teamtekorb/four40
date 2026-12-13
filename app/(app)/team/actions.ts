"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";

export async function addMember(fd: FormData) {
  await requireAdmin();
  const email = String(fd.get("email") || "").trim().toLowerCase();
  const full_name = String(fd.get("full_name") || "").trim();
  const password = String(fd.get("password") || "");
  const role = fd.get("role") === "admin" ? "admin" : "exec";
  if (!email || password.length < 8) redirect("/team?error=Password must be at least 8 characters");
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name },
  });
  if (error) redirect(`/team?error=${encodeURIComponent(error.message)}`);
  await admin.from("profiles").update({ role, full_name: full_name || null }).eq("id", data.user.id);
  revalidatePath("/team");
  redirect(`/team?ok=${encodeURIComponent(email)}`);
}

export async function updateMember(id: string, fd: FormData) {
  const { profile } = await requireAdmin();
  const admin = createAdminClient();
  const role = fd.get("role") === "admin" ? "admin" : "exec";
  if (id === profile.id && role !== "admin") redirect("/team?error=You can't remove your own admin role");
  await admin.from("profiles").update({ role, full_name: String(fd.get("full_name") || "") || null }).eq("id", id);
  revalidatePath("/team");
}

export async function removeMember(id: string) {
  const { profile } = await requireAdmin();
  if (id === profile.id) return;
  const admin = createAdminClient();
  await admin.from("leads").update({ owner_id: null }).eq("owner_id", id);
  await admin.auth.admin.deleteUser(id);
  revalidatePath("/team");
}
