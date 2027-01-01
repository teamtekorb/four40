import type { MetadataRoute } from "next";
import { getLiveSite } from "@/lib/site/store";
import { siteUrl } from "@/lib/site/url";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const c = await getLiveSite();
  return c?.seo.index ? [{ url: siteUrl() }, { url: `${siteUrl()}/quote` }] : [];
}
