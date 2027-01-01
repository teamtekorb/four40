"use server";
import { revalidatePath, updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { cleanItem } from "@/lib/site/clean";
import { deleteMedia, listMedia, startUpload } from "@/lib/site/media";
import { sectionById, type Item } from "@/lib/site/schema";
import { SITE_TAG, getDraft, getHistory, getPublished, publishDraft, saveDraft, takeOffline } from "@/lib/site/store";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const fail = (e: unknown) => ({ ok: false as const, error: (e as Error).message });
const back = (msg: string, error = false): never => redirect(`/website?${error ? "error" : "ok"}=${encodeURIComponent(msg)}`);

/** Saves one section to the draft. Visitors see nothing until someone publishes. */
export async function saveSection(id: string, data: Item): Promise<Result> {
  await requireAdmin();
  const section = sectionById(id);
  if (!section) return { ok: false, error: "Unknown section" };
  try {
    const draft = await getDraft();
    draft[section.id] = cleanItem(section.fields, data);
    await saveDraft(draft);
  } catch (e) { return fail(e); }
  revalidatePath("/website", "layout");
  return { ok: true };
}

export async function publishSite() {
  const { profile } = await requireAdmin();
  try { await publishDraft(profile.full_name || profile.email); } catch (e) { back((e as Error).message, true); }
  updateTag(SITE_TAG);
  back("Published. Visitors see the new version now.");
}

export async function unpublishSite() {
  await requireAdmin();
  try { await takeOffline(); } catch (e) { back((e as Error).message, true); }
  updateTag(SITE_TAG);
  back("The website is off. Your draft is kept.");
}

export async function discardDraft() {
  await requireAdmin();
  const live = await getPublished();
  if (live) await saveDraft(live.content);
  back("Your draft now matches the live website.");
}

export async function restoreVersion(at: string) {
  await requireAdmin();
  const v = (await getHistory()).find((x) => x.at === at);
  if (!v) back("That version is no longer kept.", true);
  else await saveDraft(v.content);
  back("Older version copied to your draft. Check the preview, then publish.");
}

export async function getMedia() {
  await requireAdmin();
  try { return { ok: true as const, media: await listMedia() }; } catch (e) { return fail(e); }
}

export async function createUpload(name: string, type: string, size: number) {
  await requireAdmin();
  try { return { ok: true as const, ...(await startUpload(name, type, size)) }; } catch (e) { return fail(e); }
}

export async function removeMedia(name: string): Promise<Result> {
  await requireAdmin();
  try {
    const [draft, live, history] = await Promise.all([getDraft(), getPublished(), getHistory()]);
    const used = (c: unknown) => JSON.stringify(c ?? "").includes(`/${name}"`);
    if (used(live?.content)) return { ok: false, error: "This file is on the live website. Replace it there and publish first." };
    if (used(draft)) return { ok: false, error: "This file is used in your draft. Replace it there first." };
    if (used(history.map((h) => h.content))) return { ok: false, error: "An older version you can restore still uses this file, so it is kept." };
    await deleteMedia(name);
  } catch (e) { return fail(e); }
  return { ok: true };
}
