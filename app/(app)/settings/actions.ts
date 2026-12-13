"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import { runFinder } from "@/lib/finder";
import { weeklySummary } from "@/lib/summary";
import { ALL_MARKETS, ALL_PRODUCTS, setState, type FinderConfig } from "@/lib/settings";

export async function saveProfile(fd: FormData) {
  await requireAdmin();
  await setState(createAdminClient(), "company_profile", { text: String(fd.get("profile") || "").slice(0, 6000) });
  revalidatePath("/settings");
  redirect("/settings?ok=profile");
}

export async function saveFinder(fd: FormData) {
  await requireAdmin();
  const modes: FinderConfig["modes"] = [];
  const dirs = Math.max(0, Math.min(5, Number(fd.get("w_dir") || 3)));
  const reqs = Math.max(0, Math.min(5, Number(fd.get("w_req") || 1)));
  const tends = Math.max(0, Math.min(5, Number(fd.get("w_ten") || 1)));
  for (let i = 0; i < Math.max(dirs, reqs, tends); i++) {
    if (i < dirs) modes.push("directories");
    if (i < reqs) modes.push("buyer_requests");
    if (i < tends) modes.push("tenders");
  }
  const cfg: FinderConfig = {
    enabled: fd.get("enabled") === "on",
    markets: fd.getAll("markets").map(String).filter((m) => ALL_MARKETS.includes(m)),
    products: fd.getAll("products").map(String).filter((p) => ALL_PRODUCTS.includes(p)),
    perRun: Math.max(3, Math.min(15, Number(fd.get("perRun") || 8))),
    modes: modes.length ? modes : ["directories"],
    autoStart: (["off", "A", "AB"].includes(String(fd.get("autoStart"))) ? fd.get("autoStart") : "off") as FinderConfig["autoStart"],
  };
  if (!cfg.markets.length) cfg.markets = ["UAE"];
  if (!cfg.products.length) cfg.products = ["Adult diapers"];
  await setState(createAdminClient(), "finder_config", cfg);
  revalidatePath("/settings");
  redirect("/settings?ok=finder");
}

export async function runFinderNow() {
  await requireAdmin();
  const r = await runFinder(createAdminClient(), { manual: true });
  revalidatePath("/settings");
  const msg = "error" in r && r.error ? `Finder error: ${r.error}` : "skipped" in r ? `Skipped: ${r.skipped}` : `Added ${"added" in r ? r.added : 0} new leads`;
  redirect(`/settings?ok=${encodeURIComponent(msg)}`);
}

export async function sendSummaryNow() {
  await requireAdmin();
  const r = await weeklySummary(createAdminClient(), { force: true });
  redirect(`/settings?ok=${encodeURIComponent("skipped" in r ? `Skipped: ${r.skipped}` : `Report sent to ${r.sent} people`)}`);
}
