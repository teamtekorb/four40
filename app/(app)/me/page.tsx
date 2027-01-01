import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PageHeader } from "@/components/ui";
import { logout } from "@/app/login/actions";
import { updateMe } from "./actions";
import { PushToggle } from "./PushToggle";

export default async function MePage({ searchParams }: { searchParams: Promise<{ error?: string; ok?: string }> }) {
  const { profile } = await requireUser();
  const sp = await searchParams;
  return (
    <div className="max-w-xl space-y-5">
      <PageHeader title="My account" />
      {sp.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{sp.error}</p>}
      {sp.ok && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved.</p>}
      <form action={updateMe} className="card space-y-3 p-4">
        <p className="text-sm text-slate-500">{profile.email} · {profile.role === "admin" ? "Admin" : "Export exec"}</p>
        <div><label className="label">Name (used to sign your emails)</label><input name="full_name" defaultValue={profile.full_name ?? ""} className="input" /></div>
        <div><label className="label">New password (leave blank to keep)</label><input name="password" type="password" className="input" autoComplete="new-password" /></div>
        <button className="btn-primary">Save</button>
      </form>
      <section className="card space-y-3 p-4 text-sm">
        <h2 className="font-semibold">Phone alerts</h2>
        <p className="text-slate-600">Get a notification when a lead replies. On iPhone, first add the app to your Home Screen (Share → Add to Home Screen) and open it from there.</p>
        <PushToggle vapidKey={process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || ""} />
      </section>
      <section className="card space-y-2 p-4 text-sm">
        <h2 className="font-semibold">Install on your phone</h2>
        <p className="text-slate-600"><b>Android (Chrome):</b> menu ⋮ → Install app. <b>iPhone (Safari):</b> Share → Add to Home Screen.</p>
      </section>
      {profile.role === "admin" && (
        <div className="flex gap-2 md:hidden">
          <Link href="/website" className="btn-secondary flex-1">Website</Link>
          <Link href="/settings" className="btn-secondary flex-1">Settings</Link>
        </div>
      )}
      <form action={logout}><button className="btn-secondary w-full">Sign out</button></form>
    </div>
  );
}
