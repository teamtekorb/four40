import type { Metadata } from "next";
import { MARKETS, PRODUCTS } from "@/lib/constants";
import { submitQuote } from "./actions";
import { Stamp } from "./Stamp";

export const metadata: Metadata = { title: "Request a quote · Four40 Healthcare" };

export default async function QuotePage({ searchParams }: { searchParams: Promise<{ sent?: string; error?: string; product?: string }> }) {
  const sp = await searchParams;
  return (
    <main className="min-h-dvh bg-brand-700 px-4 py-8 text-white md:py-14">
      <div className="mx-auto grid max-w-5xl gap-8 md:grid-cols-2 md:items-start">
        <section className="space-y-4">
          <img src="/icons/icon-192.png" alt="" className="h-12 w-12 rounded-xl" />
          <h1 className="text-3xl font-bold leading-tight md:text-5xl">Hygiene products for importers and distributors</h1>
          <p className="text-lg text-white/85">Adult diapers, baby diapers, sanitary pads and wet wipes from Four40 Healthcare, Ahmedabad, India. Our own brands or your private label.</p>
          <ul className="space-y-1 text-white/85">
            <li>ISO 9001:2015 manufacturer since 2014</li>
            <li>Mixed containers across product lines</li>
            <li>Free samples for serious buyers</li>
          </ul>
        </section>
        <section className="rounded-2xl bg-white p-5 text-slate-900 shadow-xl md:p-7">
          {sp.sent ? (
            <div className="space-y-2 py-8 text-center">
              <h2 className="text-2xl font-semibold">Thank you</h2>
              <p className="text-slate-600">We received your request. Our export team will reply within one working day.</p>
            </div>
          ) : (
            <form action={submitQuote} className="space-y-3">
              <h2 className="text-xl font-semibold">Request prices and samples</h2>
              {sp.error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{sp.error}</p>}
              <Stamp />
              <input name="fax" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className="label" htmlFor="company">Company *</label><input id="company" name="company" required className="input" /></div>
                <div><label className="label" htmlFor="name">Your name *</label><input id="name" name="name" required className="input" /></div>
                <div><label className="label" htmlFor="email">Email *</label><input id="email" name="email" type="email" required className="input" /></div>
                <div><label className="label" htmlFor="phone">WhatsApp / phone</label><input id="phone" name="phone" type="tel" className="input" placeholder="+971 …" /></div>
                <div>
                  <label className="label" htmlFor="country">Country *</label>
                  <select id="country" name="country" required className="input" defaultValue="">
                    <option value="" disabled>Choose</option>
                    {MARKETS.map((m) => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="product">Product</label>
                  <select id="product" name="product" className="input" defaultValue={sp.product ?? ""}>
                    <option value="">Choose</option>
                    {PRODUCTS.map((p) => <option key={p}>{p}</option>)}
                  </select>
                </div>
              </div>
              <div><label className="label" htmlFor="quantity">Quantity (e.g. one 40ft container a month)</label><input id="quantity" name="quantity" className="input" /></div>
              <div><label className="label" htmlFor="message">Message</label><textarea id="message" name="message" rows={4} className="input" placeholder="Sizes, brand or private label, target price…" /></div>
              <button className="btn-primary w-full py-3 text-base">Send request</button>
            </form>
          )}
        </section>
      </div>
    </main>
  );
}
