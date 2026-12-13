import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createInboundLead, normaliseEnquiry } from "@/lib/inbound";

export const dynamic = "force-dynamic";

// Public endpoint for a "Request a quote" form on your own website.
// Accepts JSON or a normal HTML form post. Add the INBOUND_ALLOWED_ORIGINS env var
// (comma-separated, e.g. https://four40healthcare.com) to allow browser posts from your site.
function cors(req: NextRequest) {
  const origin = req.headers.get("origin") || "";
  const allowed = (process.env.INBOUND_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  const h: Record<string, string> = { "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "content-type" };
  if (allowed.includes(origin)) h["Access-Control-Allow-Origin"] = origin;
  return h;
}

export async function OPTIONS(req: NextRequest) {
  return new NextResponse(null, { status: 204, headers: cors(req) });
}

export async function POST(req: NextRequest) {
  const headers = cors(req);
  let raw: Record<string, unknown> = {};
  const type = req.headers.get("content-type") || "";
  try {
    raw = type.includes("application/json") ? await req.json() : Object.fromEntries(await req.formData());
  } catch {
    return NextResponse.json({ ok: false, error: "Bad request" }, { status: 400, headers });
  }
  // Spam trap: real people never fill the hidden "fax" field.
  if (raw.fax) return NextResponse.json({ ok: true }, { headers });

  const admin = createAdminClient();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const since = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await admin.from("activities").select("id", { count: "exact", head: true })
    .eq("type", "enquiry").eq("meta->>ip", ip).gte("created_at", since);
  if ((count ?? 0) >= 5) return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429, headers });

  try {
    await createInboundLead(admin, normaliseEnquiry(raw), "Website form", { ip, page: String(raw.page || "") });
  } catch (e) {
    return NextResponse.json({ ok: false, error: (e as Error).message }, { status: 400, headers });
  }
  const back = String(raw.redirect || "");
  const allowed = (process.env.INBOUND_ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (!type.includes("application/json") && allowed.some((o) => back.startsWith(o + "/") || back === o)) return NextResponse.redirect(back, { status: 303, headers });
  return NextResponse.json({ ok: true }, { headers });
}
