import { CircleCheck, CircleHelp, CircleX } from "lucide-react";
import { cn } from "@/lib/utils";

const styles = {
  KEEP: { color: "text-keep", border: "border-keep/40", bg: "bg-keep/10", Icon: CircleCheck },
  MAYBE: { color: "text-maybe", border: "border-maybe/40", bg: "bg-maybe/10", Icon: CircleHelp },
  CUT: { color: "text-cut", border: "border-cut/40", bg: "bg-cut/10", Icon: CircleX },
  NA: { color: "text-muted", border: "border-line", bg: "bg-transparent", Icon: CircleHelp },
} as const;

export function VerdictChip({ verdict }: { verdict: "KEEP" | "MAYBE" | "CUT" | "NA" }) {
  const s = styles[verdict];
  return (
    <span
      className={cn(
        "inline-flex h-6 items-center gap-1 rounded-full border px-2 text-[11px] font-bold uppercase tracking-[0.04em]",
        s.color,
        s.border,
        s.bg,
      )}
    >
      <s.Icon size={12} strokeWidth={2} aria-hidden />
      {verdict === "NA" ? "N/A" : verdict}
    </span>
  );
}

export function ProbabilityMeter({ p, verdict }: { p: number; verdict: "KEEP" | "MAYBE" | "CUT" | "NA" }) {
  const color = verdict === "KEEP" ? "bg-keep" : verdict === "MAYBE" ? "bg-maybe" : verdict === "CUT" ? "bg-cut" : "bg-muted";
  const pct = Math.min(100, Math.max(0, p * 100));
  return (
    <div className="flex items-center gap-2">
      <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-line" role="img" aria-label={`${pct.toFixed(0)} percent`}>
        <div className={cn("h-full rounded-full", color)} style={{ width: `${pct}%` }} />
        <span aria-hidden className="absolute inset-y-0 left-[55%] w-px bg-muted/60" />
        <span aria-hidden className="absolute inset-y-0 left-[72%] w-px bg-muted/60" />
      </div>
      <span className="w-10 shrink-0 text-right font-mono text-xs font-bold tabular">{pct.toFixed(0)}%</span>
    </div>
  );
}

export function GradeBadge({ grade }: { grade: "A" | "B" | "C" | null }) {
  if (!grade) return null;
  const ring = grade === "A" ? "ring-keep/50" : grade === "C" ? "ring-maybe/50" : "ring-line";
  return (
    <span
      title={`Data quality grade ${grade}`}
      className={cn(
        "inline-flex h-5 w-5 items-center justify-center rounded-full border border-line text-[10px] font-bold text-muted ring-1",
        ring,
      )}
    >
      {grade}
    </span>
  );
}
