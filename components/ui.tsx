import { STAGE_COLORS } from "@/lib/constants";

export function StageBadge({ stage }: { stage: string }) {
  return (
    <span className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${STAGE_COLORS[stage] ?? "bg-slate-100"}`}>
      {stage}
    </span>
  );
}

export function ScoreBadge({ score }: { score: string | null }) {
  if (!score) return <span className="text-xs text-slate-400">–</span>;
  const c = score === "A" ? "bg-emerald-600" : score === "B" ? "bg-amber-500" : "bg-slate-400";
  return <span className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold text-white ${c}`}>{score}</span>;
}

export function PageHeader({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-xl font-semibold md:text-2xl">{title}</h1>
      <div className="flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

export function Select({ name, options, value, placeholder = "–", className = "input" }: {
  name: string; options: readonly string[]; value?: string | null; placeholder?: string; className?: string;
}) {
  return (
    <select name={name} defaultValue={value ?? ""} className={className}>
      <option value="">{placeholder}</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

export const usd = (n: number | null | undefined) =>
  n ? "$" + Math.round(n).toLocaleString("en-US") : "$0";

export function fmtDate(d: string | null | undefined) {
  if (!d) return "";
  return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
