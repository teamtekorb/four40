import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { InstalledAppRedirect } from "@/components/site/client";
import { Site } from "@/components/site/Site";
import { siteUrl } from "@/lib/site/url";
import { getLiveSite } from "@/lib/site/store";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const c = await getLiveSite();
  if (!c) return {};
  const { title, description, image, index } = c.seo;
  return {
    metadataBase: new URL(siteUrl()), title, description, alternates: { canonical: "/" }, robots: { index, follow: index },
    icons: { icon: "/icons/icon-192.png", apple: "/icons/apple-touch-icon.png" },
    openGraph: { title, description, url: "/", siteName: c.general.company, type: "website", images: image ? [image] : [] },
  };
}

export default async function HomePage() {
  const c = await getLiveSite();
  if (!c) redirect("/dashboard"); // the website has not been published yet
  const abs = (u: string) => (u ? new URL(u, siteUrl()).href : undefined);
  const ld = {
    "@context": "https://schema.org", "@type": "Organization", name: c.general.company, url: siteUrl(), logo: abs(c.general.logo), image: abs(c.seo.image),
    description: c.seo.description, email: c.contact.email || undefined, telephone: c.contact.whatsapp || undefined, address: c.contact.office || undefined,
    sameAs: c.contact.social.map((x: { url: string }) => x.url).filter(Boolean),
  };
  return (
    <>
      <InstalledAppRedirect />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <Site content={c} />
    </>
  );
}
