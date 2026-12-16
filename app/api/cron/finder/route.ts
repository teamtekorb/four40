import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { cronAuthorized } from "@/lib/cronAuth";
import { runFinder } from "@/lib/finder";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Called once a day by the GitHub Actions schedule. Finds new leads with AI web research.
export async function GET(req: NextRequest) {
  if (!(await cronAuthorized(req.headers.get("authorization"), req.nextUrl.searchParams.get("key"))))
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const result = await runFinder(createAdminClient());
  return NextResponse.json(result);
}
