import { NextResponse } from "next/server";
import type { Lead } from "@/lib/types";
import Papa from "papaparse";
import { createClient } from "@/lib/supabase/server";
import { EXPORT_COLUMNS } from "@/lib/columns";

export async function GET(req: Request) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.redirect(new URL("/login", req.url));
  const { data: leads } = await supabase.from("leads").select("*").order("code").limit(20000);
  const { data: team } = await supabase.from("profiles").select("id, full_name, email");
  const owner = (id: string | null) => team?.find((t) => t.id === id)?.full_name ?? "";
  const rows = ((leads ?? []) as Lead[]).map((l) =>
    Object.fromEntries(EXPORT_COLUMNS.map(([header, key]) => [header, key === "owner_id" ? owner(l.owner_id) : (l as unknown as Record<string, unknown>)[key] ?? ""])),
  );
  const csv = Papa.unparse(rows);
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="four40-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
