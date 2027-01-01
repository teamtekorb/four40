import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { Library } from "./Library";

export default async function MediaPage() {
  await requireAdmin();
  return (
    <div>
      <Link href="/website" className="text-sm text-brand-700">← Website</Link>
      <PageHeader title="Photos, videos and files" />
      <Library />
    </div>
  );
}
