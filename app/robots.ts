import type { MetadataRoute } from "next";
import { getLiveSite } from "@/lib/site/store";
import { siteUrl } from "@/lib/site/url";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const c = await getLiveSite();
  if (!c?.seo.index) return { rules: { userAgent: "*", disallow: "/" } };
  return { rules: { userAgent: "*", allow: ["/$", "/site/", "/quote", "/_next/"], disallow: "/" }, sitemap: `${siteUrl()}/sitemap.xml` };
}
