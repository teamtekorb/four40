import { BUYER_TYPES, CHANNELS, MARKETS, OFFERS, PRODUCTS, SCORE_HELP, SCORES, SOURCES, STAGES } from "@/lib/constants";
import type { Lead, Profile } from "@/lib/types";
import { Select } from "./ui";

function F({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <label className="label">{label}</label>
      {children}
    </div>
  );
}

export function LeadForm({ lead, team, isAdmin, action, submitLabel, isNew, hidden }: {
  lead?: Partial<Lead>; team: Profile[]; isAdmin: boolean;
  action: (fd: FormData) => Promise<void>; submitLabel: string; isNew?: boolean;
  hidden?: Record<string, string>;
}) {
  const l = lead ?? {};
  return (
    <form action={action} className="space-y-6">
      {Object.entries(hidden ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">Company</legend>
        <F label="Company *" wide><input name="company" required defaultValue={l.company ?? ""} className="input" /></F>
        <F label="Country"><Select name="country" options={MARKETS} value={l.country} /></F>
        <F label="City"><input name="city" defaultValue={l.city ?? ""} className="input" /></F>
        <F label="Website"><input name="website" defaultValue={l.website ?? ""} className="input" placeholder="https://" /></F>
        <F label="Buyer type"><Select name="buyer_type" options={BUYER_TYPES} value={l.buyer_type} /></F>
        <F label="Score">
          <select name="score" defaultValue={l.score ?? ""} className="input">
            <option value="">–</option>
            {SCORES.map((s) => <option key={s} value={s}>{s}: {SCORE_HELP[s]}</option>)}
          </select>
        </F>
        <F label="Source"><Select name="source" options={SOURCES} value={l.source} /></F>
        <F label="Products of interest"><Select name="product" options={PRODUCTS} value={l.product} /></F>
        <F label="Offer"><Select name="offer" options={OFFERS} value={l.offer} /></F>
        <F label="Current supplier / origin"><input name="current_supplier" defaultValue={l.current_supplier ?? ""} className="input" placeholder="e.g. Turkey, China" /></F>
        <F label="Est. annual volume (containers)"><input name="est_volume_containers" inputMode="decimal" defaultValue={l.est_volume_containers ?? ""} className="input" /></F>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">Contact</legend>
        <F label="Contact name"><input name="contact_name" defaultValue={l.contact_name ?? ""} className="input" /></F>
        <F label="Title"><input name="title" defaultValue={l.title ?? ""} className="input" placeholder="Procurement Manager" /></F>
        <F label="Email"><input name="email" type="email" defaultValue={l.email ?? ""} className="input" /></F>
        <F label="WhatsApp / phone (with country code)"><input name="phone" type="tel" defaultValue={l.phone ?? ""} className="input" placeholder="+971 50 123 4567" /></F>
        <F label="LinkedIn URL" wide><input name="linkedin_url" defaultValue={l.linkedin_url ?? ""} className="input" /></F>
      </fieldset>

      <fieldset className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold">Pipeline</legend>
        <F label="Stage"><Select name="stage" options={STAGES} value={l.stage ?? "1 New"} placeholder="1 New" /></F>
        <F label="Owner">
          <select name="owner_id" defaultValue={l.owner_id ?? ""} className="input" disabled={!isAdmin && !isNew}>
            <option value="">{isNew ? "Me" : "Unassigned"}</option>
            {team.map((p) => <option key={p.id} value={p.id}>{p.full_name || p.email}</option>)}
          </select>
        </F>
        <F label="Next action"><input name="next_action" defaultValue={l.next_action ?? ""} className="input" /></F>
        <F label="Next action date"><input name="next_action_date" type="date" defaultValue={l.next_action_date ?? ""} className="input" /></F>
        {!isNew && <>
          <F label="Last contact date"><input name="last_contact_date" type="date" defaultValue={l.last_contact_date ?? ""} className="input" /></F>
          <F label="Last channel"><Select name="last_channel" options={CHANNELS} value={l.last_channel} /></F>
          <F label="Sample AWB / tracking"><input name="sample_awb" defaultValue={l.sample_awb ?? ""} className="input" /></F>
          <F label="Quote value (USD)"><input name="quote_value_usd" inputMode="decimal" defaultValue={l.quote_value_usd ?? ""} className="input" /></F>
          <F label="Order value (USD)"><input name="order_value_usd" inputMode="decimal" defaultValue={l.order_value_usd ?? ""} className="input" /></F>
          <div className="flex items-end gap-2 pb-2 text-sm">
            <input type="hidden" name="do_not_contact_present" value="1" />
            <label className="flex items-center gap-2"><input type="checkbox" name="do_not_contact" defaultChecked={l.do_not_contact} /> Do not contact</label>
          </div>
        </>}
        <F label="Notes" wide><textarea name="notes" rows={3} defaultValue={l.notes ?? ""} className="input" /></F>
      </fieldset>

      {isNew && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="start_sequence" /> Start the automatic email sequence now (needs an email address)
        </label>
      )}
      <button className="btn-primary w-full sm:w-auto">{submitLabel}</button>
    </form>
  );
}
