import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { SECTIONS, sectionById } from "@/lib/site/schema";
import { getDraft } from "@/lib/site/store";
import { Editor } from "./Editor";

export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  await requireAdmin();
  const s = sectionById((await params).section);
  if (!s) notFound();
  const draft = await getDraft();
  return (
    <div>
      <Link href="/website" className="text-sm text-brand-700">← Website</Link>
      <PageHeader title={s.title}>
        <a href={`/website-preview#${s.anchor}`} target="_blank" className="btn-secondary">Open preview</a>
      </PageHeader>
      <nav aria-label="Website sections" className="mb-3 flex gap-1.5 overflow-x-auto pb-1 text-sm">
        {SECTIONS.map((x) => <Link key={x.id} href={`/website/${x.id}`} className={`whitespace-nowrap rounded-full border px-3 py-1 ${x.id === s.id ? "border-brand-600 bg-brand-50 text-brand-700" : "border-slate-300 bg-white text-slate-600"}`}>{x.title}</Link>)}
      </nav>
      <Editor key={s.id} sectionId={s.id} fields={s.fields} initial={draft[s.id]} anchor={s.anchor} />
    </div>
  );
}
