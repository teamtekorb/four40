"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { submitWebsiteQuote } from "@/app/(site)/actions";
import { Stamp } from "@/app/quote/Stamp";
import type { Item, Table } from "@/lib/site/schema";

/** People who installed the CRM on their phone before the website existed still open "/". Send them to the CRM. */
export function InstalledAppRedirect() {
  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) window.location.replace("/dashboard");
  }, []);
  return null;
}

export function SectionNav({ links }: { links: [string, string][] }) {
  const [on, setOn] = useState("");
  useEffect(() => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) setOn(e.target.id); }), { rootMargin: "-45% 0px -50% 0px" });
    document.querySelectorAll("main section[id]").forEach((s) => io.observe(s));
    return () => io.disconnect();
  }, []);
  return (
    <nav aria-label="Sections">
      {links.map(([id, label]) => <a key={id} href={`#${id}`} className={on === id ? "on" : undefined}>{label}</a>)}
    </nav>
  );
}

export function HeroVideo({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = ref.current;
    if (!v || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    v.muted = true;
    v.play().catch(() => {});
  }, [src]);
  return <video ref={ref} muted loop playsInline preload="none" poster={poster || undefined} src={src} aria-label="Background video of the factory" />;
}

export function Products({ categories, oem }: { categories: Item[]; oem: string }) {
  const [ci, setCi] = useState(0);
  const [lines, setLines] = useState<Record<number, number>>({});
  const tabs = useRef<HTMLDivElement>(null);
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const n = (ci + (e.key === "ArrowRight" ? 1 : categories.length - 1)) % categories.length;
    setCi(n);
    (tabs.current?.children[n] as HTMLElement | undefined)?.focus();
  };
  // Tick this category in the quote form and name the product in the message.
  const quote = (category: string, product: string) => {
    document.querySelectorAll<HTMLInputElement>('#rfq input[name="products"]').forEach((i) => { i.checked = i.value === category; });
    const m = document.querySelector<HTMLTextAreaElement>('#rfq textarea[name="message"]');
    if (m && (!m.value || m.value.startsWith("Interested in: "))) m.value = `Interested in: ${product}`;
  };
  return (
    <>
      <div className="tabs" role="tablist" aria-label="Product categories" ref={tabs} onKeyDown={onKey}>
        {categories.map((c, i) => (
          <button key={i} type="button" role="tab" id={`tab-${i}`} aria-controls={`panel-${i}`} aria-selected={i === ci} tabIndex={i === ci ? 0 : -1} onClick={() => setCi(i)}>{c.title}</button>
        ))}
      </div>
      {/* Every product is in the page, so search engines can read the full range. */}
      {categories.map((c, i) => (
        <div key={i} id={`panel-${i}`} role="tabpanel" aria-labelledby={`tab-${i}`} hidden={i !== ci}>
          {(c.lines as Item[]).map((l, j) => {
            const spec = l.spec as Table;
            const current = Math.min(lines[i] ?? 0, c.lines.length - 1);
            return (
              <div key={j} className={`panel ${l.show === false || c.show === false ? "off" : ""}`} hidden={j !== current}>
                <div className="pic">{l.image && <img src={l.image} alt={[l.name, c.brand].filter(Boolean).join(" by ")} loading="lazy" />}</div>
                <div>
                  <div className="brandline">{[c.brand, c.title].filter(Boolean).join(" · ")}</div>
                  <h3 style={{ fontSize: 36 }}>{l.name}</h3>
                  {c.lines.length > 1 && (
                    <div className="lines">
                      {(c.lines as Item[]).map((x, k) => <button key={k} type="button" aria-pressed={k === j} onClick={() => setLines({ ...lines, [i]: k })}>{x.name}</button>)}
                    </div>
                  )}
                  {l.text && <p>{l.text}</p>}
                  {l.features.length > 0 && <ul className="feat">{(l.features as string[]).map((x, k) => <li key={k}>{x}</li>)}</ul>}
                  {spec.rows.length > 0 && (
                    <div style={{ overflowX: "auto" }}>
                      <table className="spec">
                        <thead><tr>{spec.head.map((x, k) => <th key={k}>{x}</th>)}</tr></thead>
                        <tbody>{spec.rows.map((r, k) => <tr key={k}>{r.map((x, m) => <td key={m}>{x}</td>)}</tr>)}</tbody>
                      </table>
                    </div>
                  )}
                  {oem && <p className="oem">{oem}</p>}
                  <div className="row"><a className="btn r" href="#rfq" onClick={() => quote(c.title, l.name)}>Quote for {String(l.name).toLowerCase()}</a></div>
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}

export function QuoteForm({ quote, categories, preview }: { quote: Item; categories: string[]; preview: boolean }) {
  const [state, action, pending] = useActionState(submitWebsiteQuote, {});
  const [note, setNote] = useState("");
  if (state.ok) return <div className="ok" role="status">{quote.thanks}</div>;
  return (
    // Without scripts the form still posts to the action. With them we submit by hand, because React
    // clears a form after its action and the buyer would lose what they typed if sending fails.
    <form action={action} onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      if (preview) setNote("This is the preview, so nothing was sent."); else startTransition(() => action(fd));
    }}>
      <Stamp />
      <div className="trap" aria-hidden="true"><input name="fax" tabIndex={-1} autoComplete="off" /></div>
      <label>Full name<input name="name" required autoComplete="name" maxLength={120} /></label>
      <label>Company<input name="company" required autoComplete="organization" maxLength={200} /></label>
      <label>Business email<input name="email" type="email" required autoComplete="email" maxLength={200} /></label>
      <label>WhatsApp number<input name="phone" type="tel" autoComplete="tel" maxLength={60} /></label>
      <label>Country
        <select name="country" required defaultValue=""><option value="" disabled>Choose</option>{(quote.countries as string[]).map((c) => <option key={c}>{c}</option>)}</select>
      </label>
      <label>Monthly volume<select name="volume">{(quote.volumes as string[]).map((c) => <option key={c}>{c}</option>)}</select></label>
      {categories.length > 0 && (
        <fieldset className="full"><legend>Products</legend>
          {categories.map((c) => <label key={c}><input type="checkbox" name="products" value={c} />{c}</label>)}
        </fieldset>
      )}
      <fieldset className="full"><legend>Brand</legend>
        <label><input type="radio" name="brand" value="own" defaultChecked />Four40 brands</label>
        <label><input type="radio" name="brand" value="private" />My own private label</label>
        <label><input type="radio" name="brand" value="unsure" />Not sure yet</label>
      </fieldset>
      <label className="full">Message<textarea name="message" maxLength={3000} placeholder="Sizes, target price, port of delivery" /></label>
      <button className="btn r full" type="submit" disabled={pending}>{pending ? "Sending…" : "Send request"}</button>
      {note && <div className="ok full" role="status">{note}</div>}
      {state.error && <div className="err full" role="alert">{state.error}</div>}
    </form>
  );
}
