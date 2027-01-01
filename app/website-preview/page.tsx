import { Site } from "@/components/site/Site";
import { requireAdmin } from "@/lib/auth";
import { getDraft } from "@/lib/site/store";

export default async function PreviewPage() {
  await requireAdmin();
  return <Site content={await getDraft()} preview />;
}
