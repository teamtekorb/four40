import { requireUser } from "@/lib/auth";
import { LeadForm } from "@/components/LeadForm";
import { PageHeader } from "@/components/ui";
import { createLead } from "../actions";
import type { Profile } from "@/lib/types";

export default async function NewLead() {
  const { supabase, profile } = await requireUser();
  const { data: team } = await supabase.from("profiles").select("*").order("full_name");
  return (
    <div className="max-w-3xl">
      <PageHeader title="New lead" />
      <div className="card p-4 md:p-6">
        <LeadForm team={(team ?? []) as Profile[]} isAdmin={profile.role === "admin"} action={createLead} submitLabel="Save lead" isNew />
      </div>
    </div>
  );
}
