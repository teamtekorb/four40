import type { SiteContent } from "@/lib/site/clean";
import type { Item } from "@/lib/site/schema";
import { HeroVideo, Products, QuoteForm, SectionNav } from "./client";

const ICON: Record<string, React.ReactNode> = {
  medal: <><circle cx="12" cy="9" r="6" /><path d="M8.5 14 7 22l5-3 5 3-1.5-8" /></>,
  shield: <><path d="M12 2 4 5v6c0 5 3.5 9 8 11 4.5-2 8-6 8-11V5z" /><path d="m8.5 12 2.5 2.5 4.5-5" /></>,
  document: <><rect x="3" y="4" width="18" height="16" rx="1" /><path d="M7 9h10M7 13h6" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18" /></>,
  factory: <><path d="M4 20V9l8-5 8 5v11" /><path d="M9 20v-6h6v6" /></>,
};
const cols = (n: number) => ({ "--n": Math.max(1, n) }) as React.CSSProperties;
// In the preview, switched-off items are still drawn, with a dashed outline. Live content has them removed already.
const off = (x: Item) => (x.show === false ? "off" : undefined);

function Head({ s }: { s: Item }) {
  return (
    <>
      {s.kicker && <span className="k">{s.kicker}</span>}
      <h2>{s.title}</h2>
    </>
  );
}

function Steps({ items, style }: { items: Item[]; style?: React.CSSProperties }) {
  if (!items.length) return null;
  return (
    <div className="proc" style={{ ...cols(Math.min(items.length, 5)), ...style }}>
      {items.map((x, i) => <div key={i} className={off(x)}><b>{x.title}</b><p>{x.text}</p></div>)}
    </div>
  );
}

const figureText = (v: string) => (v.endsWith("+") ? <>{v.slice(0, -1)}<em>+</em></> : v || "…");

export function Site({ content: c, preview = false }: { content: SiteContent; preview?: boolean }) {
  const { general: g, contact, hero, certs, about, products, factory, quality, faq, quote } = c;
  const exp = c.export;
  const wa = String(contact.whatsapp).replace(/\D/g, "");
  const waLink = `https://wa.me/${wa}`;
  const on = (s: Item) => preview || s.show !== false;
  const hasProducts = on(products) && products.categories.length > 0;
  const nav = ([
    ["about", "Company", on(about)], ["products", "Products", hasProducts], ["factory", "Factory", on(factory)],
    ["quality", "Quality", on(quality)], ["export", "Export & OEM", on(exp)], ["faq", "FAQ", on(faq) && faq.items.length > 0],
  ] as [string, string, boolean][]).filter((x) => x[2]).map(([id, label]): [string, string] => [id, label]);
  const categories = (products.categories as Item[]).filter((x) => x.lines.length);

  return (
    <div style={{ "--red": g.accent, "--ind": g.brand } as React.CSSProperties}>
      {preview && <div className="pv">Preview of your draft. Dashed items are off and hidden from visitors.</div>}
      {g.notice && <div className="notice">{g.notice}</div>}
      <div className="top"><div className="in"><span>{g.topline}</span><span>{wa && <a href={waLink}>WhatsApp {contact.whatsapp}</a>}{wa && contact.email && " · "}{contact.email && <a href={`mailto:${contact.email}`}>{contact.email}</a>}</span></div></div>
      <header>
        <div className="nav">
          <a className="logo" href="#top" aria-label={g.company}>
            {g.logo ? <img src={g.logo} alt={g.company} /> : <><b>FOUR<i>40</i></b><small>{String(g.company).replace(/^Four40\s+/i, "")}</small></>}
          </a>
          <SectionNav links={nav} />
          <a className="btn r" href="#rfq">{hero.cta || "Request a quote"}</a>
        </div>
        <nav className="secnav" aria-label="Sections">
          {nav.map(([id, label]) => <a key={id} href={`#${id}`}>{label}</a>)}<a href="#rfq">Contact</a>
        </nav>
      </header>

      <main id="top">
        <section className="hero">
          {hero.video ? <HeroVideo src={hero.video} poster={hero.poster} /> : hero.poster && <img className="still" src={hero.poster} alt="" />}
          <div className="in">
            <h1>{hero.title}</h1>
            <p>{hero.text}</p>
            <div className="row">
              <a className="btn r" href="#rfq">{hero.cta || "Request a quote"}</a>
              {hero.cta2 && factory.video && on(factory) && (
                <a className="btn l" href="#factory"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>{hero.cta2}</a>
              )}
              {hero.catalogue && <a className="btn l" href={hero.catalogue} target="_blank" rel="noopener">Download catalogue</a>}
            </div>
            {hero.stats.length > 0 ? (
              <div className="kpis" style={cols(hero.stats.length)}>
                {(hero.stats as Item[]).map((x, i) => <div key={i} className={off(x)}><b>{figureText(x.value)}</b><span>{x.label}</span></div>)}
              </div>
            ) : <div style={{ height: 72 }} />}
          </div>
        </section>

        {on(certs) && certs.items.length > 0 && (
          <div className="certs" id="certs" style={cols(certs.items.length)}>
            {(certs.items as Item[]).map((x, i) => (
              <div key={i} className={off(x)}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">{ICON[x.icon]}</svg>
                <p><b>{x.title}</b><span>{x.text}{x.file && <> · <a href={x.file} target="_blank" rel="noopener">View copy</a></>}</span></p>
              </div>
            ))}
          </div>
        )}

        {on(about) && (
          <section className={`band ${off(about) ?? ""}`} id="about">
            <div className={about.image ? "in two" : "in"}>
              <div>
                <Head s={about} />
                {about.intro && <p className="sub">{about.intro}</p>}
                {about.text && <p>{about.text}</p>}
                {about.brands.length > 0 && <div className="facts">{(about.brands as Item[]).map((x, i) => <div key={i} className={off(x)}><b>{x.name}</b><span>{x.text}</span></div>)}</div>}
              </div>
              {about.image && (
                <figure className="ph-img" style={{ margin: 0 }}>
                  <img src={about.image} alt={about.caption} loading="lazy" width={1400} height={1100} />
                  {about.caption && <figcaption>{about.caption}</figcaption>}
                </figure>
              )}
            </div>
          </section>
        )}

        {hasProducts && (
          <section className={`band lt ${off(products) ?? ""}`} id="products">
            <div className="in">
              <Head s={products} />
              {products.intro && <p className="sub">{products.intro}</p>}
              <Products categories={categories} oem={products.oem} />
            </div>
          </section>
        )}

        {on(factory) && (
          <section className={`band dk ${off(factory) ?? ""}`} id="factory">
            <div className="in">
              <div className="two" style={{ alignItems: "end", marginBottom: 32 }}>
                <div><Head s={factory} /></div>
                {factory.intro && <p className="sub" style={{ margin: 0 }}>{factory.intro}</p>}
              </div>
              {factory.video && <div className="vid"><video controls playsInline preload="none" poster={factory.poster || undefined} src={factory.video} aria-label="Factory tour" /></div>}
              {factory.photos.length > 0 && <div className="gal">{(factory.photos as Item[]).filter((x) => x.image).map((x, i) => <img key={i} className={off(x)} src={x.image} alt={x.alt} loading="lazy" />)}</div>}
              {factory.capacity.length > 0 && <div className="caps" style={cols(factory.capacity.length)}>{(factory.capacity as Item[]).map((x, i) => <div key={i} className={off(x)}><b>{x.value || "…"}</b><span>{x.label}</span></div>)}</div>}
            </div>
          </section>
        )}

        {on(quality) && (
          <section className={`band ${off(quality) ?? ""}`} id="quality">
            <div className="in">
              <Head s={quality} />
              {quality.intro && <p className="sub">{quality.intro}</p>}
              <Steps items={quality.steps} />
            </div>
          </section>
        )}

        {on(exp) && (
          <section className={`band lt ${off(exp) ?? ""}`} id="export">
            <div className="in">
              <div className={exp.terms.length ? "two" : undefined} style={{ alignItems: "start" }}>
                <div><Head s={exp} />{exp.intro && <p className="sub">{exp.intro}</p>}</div>
                {exp.terms.length > 0 && (
                  <div className="terms" style={{ gridTemplateColumns: "repeat(2,minmax(0,1fr))", marginTop: 0 }}>
                    {(exp.terms as Item[]).map((x, i) => <div key={i} className={off(x)}><b>{x.label}</b><span>{x.value || "…"}</span></div>)}
                  </div>
                )}
              </div>
              <Steps items={exp.steps} style={{ marginTop: 48 }} />
              {exp.markets.length > 0 && <div className="mk" style={cols(Math.min(exp.markets.length, 3))}>{(exp.markets as Item[]).map((x, i) => <div key={i} className={off(x)}><h3>{x.title}</h3><p>{x.text}</p>{x.tag && <small>{x.tag}</small>}</div>)}</div>}
            </div>
          </section>
        )}

        {on(faq) && faq.items.length > 0 && (
          <section className={`band ${off(faq) ?? ""}`} id="faq">
            <div className="in two" style={{ alignItems: "start" }}>
              <div><Head s={faq} />{faq.intro && <p className="sub">{faq.intro}</p>}</div>
              <div>{(faq.items as Item[]).map((x, i) => <details key={i} open={i === 0} className={off(x)}><summary>{x.q}</summary><p style={{ whiteSpace: "pre-line" }}>{x.a || "…"}</p></details>)}</div>
            </div>
          </section>
        )}

        <section className="band dk" id="rfq">
          <div className="in two" style={{ alignItems: "start" }}>
            <div>
              <Head s={quote} />
              {quote.intro && <p className="sub">{quote.intro}</p>}
              <div className="direct">
                {wa && <div><b>{contact.phone ? "WhatsApp" : "WhatsApp and phone"}</b><a href={waLink}>{contact.whatsapp}</a></div>}
                {contact.phone && <div><b>Phone</b><a href={`tel:${String(contact.phone).replace(/[^\d+]/g, "")}`}>{contact.phone}</a></div>}
                {contact.email && <div><b>Email</b><a href={`mailto:${contact.email}`}>{contact.email}</a></div>}
                {contact.factory && <div><b>Factory</b>{contact.factory}</div>}
                {contact.office && <div><b>Head office</b>{contact.office}</div>}
              </div>
            </div>
            <QuoteForm quote={quote} categories={[...new Set(categories.map((x) => String(x.title)))]} preview={preview} />
          </div>
        </section>
      </main>

      <footer>
        <div className="in">
          <span>© {new Date().getFullYear()} {[g.company, g.footer].filter(Boolean).join(" · ")}</span>
          <span>{hasProducts && <><a href="#products">Products</a> · </>}{on(exp) && <><a href="#export">Private label</a> · </>}<a href="#rfq">Contact</a></span>
          {contact.social.length > 0 && <span>{(contact.social as Item[]).filter((x) => x.url).map((x, i) => <span key={i}>{i > 0 && " · "}<a href={x.url} target="_blank" rel="noopener">{x.name}</a></span>)}</span>}
        </div>
      </footer>
      <div className="dock" style={wa ? undefined : { gridTemplateColumns: "1fr" }}><a className="btn r" href="#rfq">Get a quote</a>{wa && <a className="btn wa" href={waLink}>WhatsApp</a>}</div>
    </div>
  );
}
