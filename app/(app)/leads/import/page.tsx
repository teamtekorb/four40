import { PageHeader } from "@/components/ui";
import { ImportForm } from "./ImportForm";

export default function ImportPage() {
  return (
    <div className="max-w-3xl">
      <PageHeader title="Import leads" />
      <div className="card space-y-3 p-4 text-sm md:p-6">
        <p>Upload your lead tracker (.xlsx) or any CSV. Columns are matched by their header, using the same names as the tracker: Company, Country, City, Email, WhatsApp / phone, Products of interest, Score, Stage and so on.</p>
        <p className="text-slate-500">Rows whose email, or company and country, are already in the app are skipped, so it is safe to import the same file again. Imported leads are assigned to you; the admin can reassign them from the Leads list.</p>
        <ImportForm />
      </div>
    </div>
  );
}
