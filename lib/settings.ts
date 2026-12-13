import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { MARKETS, PRODUCTS } from "./constants";

export type FinderConfig = {
  enabled: boolean;
  markets: string[];
  products: string[];
  perRun: number;
  modes: ("directories" | "tenders" | "buyer_requests")[];
  autoStart: "off" | "A" | "AB";
};

export const DEFAULT_FINDER: FinderConfig = {
  enabled: true,
  markets: ["UAE", "Saudi Arabia", "Oman", "Kuwait", "Qatar", "Bahrain", "Sri Lanka", "Nepal", "Maldives", "Bangladesh"],
  products: ["Adult diapers", "Baby diapers", "Sanitary pads", "Wet wipes"],
  perRun: 8,
  modes: ["directories", "directories", "buyer_requests", "directories", "tenders"],
  autoStart: "off",
};

export const DEFAULT_PROFILE = `Four40 Healthcare Pvt Ltd, Ahmedabad, India. Established 2014. ISO 9001:2015.
Products: adult diapers (brand Four40), baby diapers (White Mommy Care), sanitary pads (Simper), wet wipes.
Offers: own brands and private label / OEM for importers and distributors.
Add here: other certifications, monthly capacity, MOQ, payment terms, FOB price ranges, lead times.`;

export async function getState<T>(admin: SupabaseClient, key: string, fallback: T): Promise<T> {
  const { data } = await admin.from("app_state").select("value").eq("key", key).maybeSingle();
  return (data?.value as T) ?? fallback;
}

export async function setState(admin: SupabaseClient, key: string, value: unknown) {
  await admin.from("app_state").upsert({ key, value, updated_at: new Date().toISOString() });
}

export async function getFinderConfig(admin: SupabaseClient) {
  const c = await getState<Partial<FinderConfig>>(admin, "finder_config", {});
  return { ...DEFAULT_FINDER, ...c } as FinderConfig;
}

export async function getCompanyProfile(admin: SupabaseClient) {
  const p = await getState<{ text?: string }>(admin, "company_profile", {});
  return p.text || DEFAULT_PROFILE;
}

export const ALL_MARKETS = MARKETS.filter((m) => m !== "Other");
export const ALL_PRODUCTS = PRODUCTS.filter((p) => p !== "Multiple");
