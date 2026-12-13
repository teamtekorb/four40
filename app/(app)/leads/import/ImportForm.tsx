"use client";
import { useState, useTransition } from "react";
import Papa from "papaparse";
import { rowsToLeads, type Cell } from "@/lib/importMap";
import { importLeads, type ImportRow } from "../actions";

export function ImportForm() {
  const [preview, setPreview] = useState<{ leads: ImportRow[]; mapped: string[] } | null>(null);
  const [result, setResult] = useState<string>("");
  const [pending, start] = useTransition();

  async function onFile(file: File) {
    setResult("");
    let rows: Cell[][] = [];
    if (file.name.toLowerCase().endsWith(".xlsx")) {
      const { default: readExcel } = await import("read-excel-file/browser");
      const sheets = await readExcel(file);
      const sheet = sheets.find((s) => s.sheet.toLowerCase() === "leads") ?? sheets[0];
      rows = sheet.data as Cell[][];
    } else {
      const text = await file.text();
      rows = Papa.parse<string[]>(text, { skipEmptyLines: true }).data;
    }
    setPreview(rowsToLeads(rows));
  }

  return (
    <div className="space-y-3">
      <input type="file" accept=".xlsx,.csv" className="input" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
      {preview && (
        <div className="space-y-2 rounded-lg bg-slate-50 p-3">
          <p><b>{preview.leads.length}</b> leads found. Matched columns: {preview.mapped.join(", ") || "none"}.</p>
          {preview.leads.slice(0, 5).map((l, i) => (
            <div key={i} className="text-xs text-slate-600">{String(l.company)} · {String(l.country ?? "")} · {String(l.email ?? "")}</div>
          ))}
          <button
            className="btn-primary"
            disabled={pending || preview.leads.length === 0}
            onClick={() => start(async () => {
              const r = await importLeads(preview.leads);
              setResult(r.error ? `Stopped with an error after ${r.added}: ${r.error}` : `Added ${r.added} leads, skipped ${r.skipped} duplicates or blank rows.`);
              setPreview(null);
            })}
          >
            {pending ? "Importing…" : `Import ${preview.leads.length} leads`}
          </button>
        </div>
      )}
      {result && <p className="rounded-lg bg-emerald-50 px-3 py-2 text-emerald-800">{result} <a className="underline" href="/leads">View leads</a></p>}
    </div>
  );
}
