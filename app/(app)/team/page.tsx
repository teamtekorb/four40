import { requireAdmin } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { addMember, removeMember, updateMember } from "./actions";
import type { Profile } from "@/lib/types";

export default async function TeamPage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { supabase, profile } = await requireAdmin();
  const sp = await searchParams;
  const { data } = await supabase.from("profiles").select("*").order("created_at");
  const team = (data ?? []) as Profile[];
  const { data: leads } = await supabase.from("leads").select("owner_id, stage, order_value_usd").limit(20000);
  const stat = (id: string) => {
    const mine = (leads ?? []).filter((l) => l.owner_id === id);
    return {
      total: mine.length,
      active: mine.filter((l) => ["2 Contacted", "3 Replied", "4 Sample sent", "5 Negotiation"].includes(l.stage)).length,
      won: mine.filter((l) => l.stage === "6 Order won").reduce((s, l) => s + (l.order_value_usd || 0), 0),
    };
  };

  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="Team"><a href="/settings" className="btn-secondary">Settings</a></PageHeader>
      {sp.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{sp.error}</p>}
      {sp.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Added {sp.ok}. Share the app link and their password with them.</p>}

      <section className="card divide-y divide-slate-100">
        {team.map((m) => {
          const s = stat(m.id);
          return (
            <div key={m.id} className="p-4">
              <form action={updateMember.bind(null, m.id)} className="flex flex-wrap items-end gap-2">
                <div className="min-w-40 flex-1">
                  <label className="label">{m.email}</label>
                  <input name="full_name" defaultValue={m.full_name ?? ""} className="input" />
                </div>
                <select name="role" defaultValue={m.role} className="input w-auto">
                  <option value="exec">Export exec (own leads)</option>
                  <option value="admin">Admin (everything)</option>
                </select>
                <button className="btn-secondary">Save</button>
              </form>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>{s.total} leads · {s.active} in progress · ${Math.round(s.won).toLocaleString()} won</span>
                {m.id !== profile.id && (
                  <form action={removeMember.bind(null, m.id)}>
                    <ConfirmButton message={`Remove ${m.email}? Their leads become unassigned.`} className="text-rose-600 hover:underline">Remove</ConfirmButton>
                  </form>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <section className="card p-4">
        <h2 className="mb-3 font-semibold">Add a team member</h2>
        <form action={addMember} className="grid gap-2 sm:grid-cols-2">
          <input name="full_name" placeholder="Full name" className="input" required />
          <input name="email" type="email" placeholder="Email" className="input" required />
          <input name="password" type="text" placeholder="Starting password (8+ characters)" className="input" required minLength={8} />
          <select name="role" className="input" defaultValue="exec">
            <option value="exec">Export exec: sees own and unassigned leads</option>
            <option value="admin">Admin: sees everything, manages team</option>
          </select>
          <button className="btn-primary sm:col-span-2">Add member</button>
        </form>
      </section>
    </div>
  );
}
