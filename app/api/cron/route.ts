import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkReplies, sendDueEmails } from "@/lib/jobs";
import { weeklySummary } from "@/lib/summary";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

// Called every 30 minutes by the GitHub Actions schedule (or any cron service).
// Checks replies first so nobody who just answered gets another follow-up.
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  const given = req.headers.get("authorization")?.replace("Bearer ", "") ?? req.nextUrl.searchParams.get("key");
  if (!secret || given !== secret) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const admin = createAdminClient();
  const result: Record<string, unknown> = {};
  try {
    result.replies = await checkReplies(admin);
  } catch (e) {
    result.replies = { error: (e as Error).message };
  }
  try {
    result.send = await sendDueEmails(admin);
  } catch (e) {
    result.send = { error: (e as Error).message };
  }
  try {
    result.weekly = await weeklySummary(admin);
  } catch (e) {
    result.weekly = { error: (e as Error).message };
  }
  await admin.from("app_state").upsert({ key: "last_cron", value: { at: new Date().toISOString(), result } });
  return NextResponse.json(result);
}
