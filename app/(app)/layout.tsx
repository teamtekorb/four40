import "../globals.css";
import { crmMetadata, crmViewport } from "@/lib/crmMeta";
import { Nav } from "@/components/Nav";
import { RegisterSW } from "@/components/RegisterSW";
import { requireUser } from "@/lib/auth";

export const metadata = crmMetadata;
export const viewport = crmViewport;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { profile } = await requireUser();
  return (
    <div className="min-h-dvh">
      <RegisterSW />
      <Nav isAdmin={profile.role === "admin"} />
      <main className="mx-auto max-w-6xl px-4 pb-24 pt-4 md:ml-56 md:px-8 md:pb-10 md:pt-8">{children}</main>
    </div>
  );
}
