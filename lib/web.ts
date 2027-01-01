import "server-only";

export function domainOf(url: string | null | undefined) {
  if (!url) return null;
  try {
    const u = new URL(url.startsWith("http") ? url : `https://${url}`);
    return u.hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}

const PRIVATE = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|169\.254\.|0\.|\[?::1\]?$)/i;

// Fetches a public web page and returns its visible text (first ~20k characters).
export async function fetchPageText(url: string, timeoutMs = 8000): Promise<string | null> {
  let u: URL;
  try {
    u = new URL(url.startsWith("http") ? url : `https://${url}`);
  } catch {
    return null;
  }
  if (!["http:", "https:"].includes(u.protocol) || PRIVATE.test(u.hostname)) return null;
  try {
    const res = await fetch(u, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { "user-agent": "Mozilla/5.0 (compatible; LeadCheck/1.0)", accept: "text/html" },
      redirect: "follow",
    });
    if (!res.ok || !(res.headers.get("content-type") || "").includes("text/html")) return null;
    const html = (await res.text()).slice(0, 400_000);
    const mailtos = [...html.matchAll(/mailto:([^"'?>\s]+)/gi)].map((m) => m[1]).join(" ");
    const text = html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&#64;|&commat;/g, "@")
      .replace(/\s+/g, " ");
    return (text + " " + mailtos).slice(0, 20_000);
  } catch {
    return null;
  }
}

const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const JUNK = /(example\.|sentry|wixpress|\.png|\.jpg|\.gif|\.webp|noreply|no-reply|domain\.com|email\.com)/i;

export function emailsIn(text: string) {
  return [...new Set((text.match(EMAIL) || []).map((e) => e.toLowerCase()).filter((e) => !JUNK.test(e)))];
}

// Visits the homepage and the usual contact pages, returning the text and the emails seen there.
export async function scanCompanySite(website: string) {
  const base = website.startsWith("http") ? website : `https://${website}`;
  try { new URL(base); } catch { return { reachable: false, text: "", emails: [] as string[] }; }
  const pages = [base, ...["/contact", "/contact-us", "/contactus", "/about"].map((p) => new URL(p, base).toString())];
  const texts = await Promise.all(pages.map((p) => fetchPageText(p, 7000)));
  const all = texts.filter(Boolean).join(" ");
  return { reachable: Boolean(texts[0]), text: all.slice(0, 15_000), emails: emailsIn(all) };
}

export const clientIp = (h: Headers) => h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
