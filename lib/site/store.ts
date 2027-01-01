import "server-only";
import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { completeContent, liveContent, type SiteContent } from "./clean";

// The website lives in the existing app_state table, so no database change is needed:
//   site_draft      what admins are editing
//   site_published  what visitors see (missing = the website is off)
//   site_history    the last published versions
export const SITE_TAG = "site";
export type Version = { at: string; by: string; content: SiteContent };
const KEEP = 15;

async function read<T>(key: string): Promise<T | null> {
  const { data, error } = await createAdminClient().from("app_state").select("value").eq("key", key).maybeSingle();
  if (error) throw new Error(`Could not load the website: ${error.message}`);
  return (data?.value as T) ?? null;
}

async function write(key: string, value: unknown) {
  const { error } = await createAdminClient().from("app_state").upsert({ key, value, updated_at: new Date().toISOString() });
  if (error) throw new Error(`Could not save the website: ${error.message}`);
}

/** The live website for visitors. Cached until someone publishes. Null while the website is off. */
export const getLiveSite = unstable_cache(async (): Promise<SiteContent | null> => {
  const v = await read<Version>("site_published");
  return v ? liveContent(completeContent(v.content)) : null;
}, ["site-live"], { tags: [SITE_TAG] });

export async function getPublished() {
  const v = await read<Version>("site_published");
  return v ? { ...v, content: completeContent(v.content) } : null;
}

export async function getDraft(): Promise<SiteContent> {
  return completeContent(await read("site_draft"));
}

export const saveDraft = (c: SiteContent) => write("site_draft", c);

export async function getHistory() {
  return (await read<Version[]>("site_history")) ?? [];
}

export async function publishDraft(by: string) {
  const v: Version = { at: new Date().toISOString(), by, content: await getDraft() };
  const history = await getHistory();
  // Keep the draft as its own row from now on, so later changes to the starting content never alter it.
  await saveDraft(v.content);
  await write("site_history", [v, ...history].slice(0, KEEP));
  await write("site_published", v);
}

export async function takeOffline() {
  const { error } = await createAdminClient().from("app_state").delete().eq("key", "site_published");
  if (error) throw new Error(error.message);
}
