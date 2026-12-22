"use client";

import { Bookmark, ShieldCheck, SlidersHorizontal, Share2 } from "lucide-react";
import { useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { GradeBadge, ProbabilityMeter, VerdictChip } from "./verdict";

export interface ResultLeg {
  legId: string;
  position: number;
  home: string;
  away: string;
  league: string | null;
  kickoffAt: string | null;
  marketKey: string | null;
  pickLabel: string;
  odds: number;
  pFinal: number | null;
  grade: "A" | "B" | "C" | null;
  verdict: "KEEP" | "MAYBE" | "CUT" | "NA";
  reason: string | null;
}

export interface FrontierPoint {
  totalOdds: number;
  jointProbability: number;
  legIds: string[];
}

export interface CutResponse {
  id: string;
  totalOdds: number;
  jointProbability: number;
  lift: number;
  reachedTarget: boolean;
  notes: string[];
  kept: { legId: string }[];
  dropped: { legId: string; reason: string }[];
}

export type Mode = "SAFEST" | "BALANCED" | "VALUE";

export interface ResultsSummary {
  totalOdds: number | null;
  jointProbability: number | null;
  expectedLegsLost: number | null;
  verdictCounts: Record<string, number>;
}

function formatChance(p: number): { pct: string; oneIn: string } {
  const pctValue = p * 100;
  const pct = pctValue >= 0.01 ? `${pctValue.toFixed(1)}%` : `${pctValue.toPrecision(2)}%`;
  const oneIn = p > 0 ? `About 1 in ${Math.round(1 / p).toLocaleString()}` : "Very unlikely";
  return { pct, oneIn };
}

export function ResultsView({
  analysisId,
  summary,
  legs,
  frontiers,
  disclaimer,
}: {
  analysisId: string;
  summary: ResultsSummary;
  legs: ResultLeg[];
  frontiers: Record<Mode, FrontierPoint[]>;
  disclaimer: string;
}) {
  const [mode, setMode] = useState<Mode>("SAFEST");
  const [sortByRisk, setSortByRisk] = useState(true);
  const [shareUrl, setShareUrl] = useState<string | null>(null);
  const [sharing, setSharing] = useState(false);
  const [trackedId, setTrackedId] = useState<string | null>(null);
  const [tracking, setTracking] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(
    () => new Set(legs.filter((l) => l.pFinal !== null && l.verdict !== "NA").map((l) => l.legId)),
  );
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [exported, setExported] = useState<{ code: string; url: string | null } | null>(null);
  const [exportBookmaker, setExportBookmaker] = useState<"sportybet" | "bet9ja" | "betking">("sportybet");
  const [copied, setCopied] = useState(false);
  const points = frontiers[mode];
  const [index, setIndex] = useState(points.length - 1);

  async function share() {
    setSharing(true);
    const res = await fetch(`/api/v1/analyses/${analysisId}/share`, { method: "POST" });
    const json = await res.json();
    setSharing(false);
    if (res.ok) setShareUrl(json.data.url);
  }

  async function track() {
    setTracking(true);
    const res = await fetch("/api/v1/tracked-slips", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ analysisId }),
    });
    const json = await res.json();
    setTracking(false);
    if (res.ok) setTrackedId(json.data.id);
  }

  const point = points[index] ?? points[points.length - 1];
  const keptIds = selected;
  const originalJoint = summary.jointProbability ?? 0;
  const lift = point && originalJoint > 0 ? point.jointProbability / originalJoint : 0;
  const chance = point ? formatChance(point.jointProbability) : null;

  const sorted = useMemo(
    () => [...legs].sort((a, b) => (sortByRisk ? (a.pFinal ?? 0) - (b.pFinal ?? 0) : a.position - b.position)),
    [legs, sortByRisk],
  );

  function pickPreset(target: number) {
    if (points.length === 0) return;
    let best = 0;
    let bestDiff = Infinity;
    points.forEach((p, i) => {
      const diff = Math.abs(p.totalOdds - target);
      if (diff < bestDiff) {
        bestDiff = diff;
        best = i;
      }
    });
    setIndex(best);
  }

  const selectedLegs = legs.filter((l) => selected.has(l.legId));
  const selectedOdds = selectedLegs.reduce((acc, l) => acc * l.odds, 1);

  function toggleSelected(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
    setExported(null);
    setCreateError(null);
  }

  async function createCode() {
    if (selected.size === 0) return;
    setCreating(true);
    setExported(null);
    setCreateError(null);
    try {
      const cutRes = await fetch(`/api/v1/analyses/${analysisId}/cut`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          targetMin: Math.max(1.01, Number(selectedOdds.toFixed(3))),
          mode,
          lockLegIds: [...selected],
          excludeLegIds: legs.filter((l) => !selected.has(l.legId)).map((l) => l.legId),
        }),
      });
      const cutJson = await cutRes.json();
      if (!cutRes.ok) {
        setCreateError(cutJson?.error?.message ?? "Could not cut this slip.");
        return;
      }

      if (exportBookmaker === "betking") {
        const textRes = await fetch(`/api/v1/cuts/${cutJson.data.id}/text`);
        const textJson = await textRes.json();
        if (textRes.ok) {
          await navigator.clipboard?.writeText(textJson.data.text).catch(() => {});
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        }
        return;
      }

      const expRes = await fetch(`/api/v1/cuts/${cutJson.data.id}/export`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmaker: exportBookmaker }),
      });
      const expJson = await expRes.json();
      if (!expRes.ok) {
        setCreateError(expJson?.error?.message ?? "Could not create the code.");
        return;
      }
      setExported(expJson.data);
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-5 pb-10">
      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">Total odds</p>
            <p className="mt-1 font-mono text-3xl font-bold tabular">{summary.totalOdds?.toFixed(2) ?? "-"}</p>
          </div>
          <div className="text-right">
            <p className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">Chance all legs land</p>
            <p className="mt-1 font-mono text-4xl font-bold tabular text-maybe">
              {summary.jointProbability !== null ? formatChance(summary.jointProbability).pct : "-"}
            </p>
            <p className="mt-1 text-xs text-muted">
              {summary.jointProbability !== null ? formatChance(summary.jointProbability).oneIn : ""}
            </p>
          </div>
        </div>

        <div className="mt-5 border-t border-dashed border-line pt-4">
          <dl className="grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-muted">Legs</dt>
              <dd className="mt-0.5 font-mono font-bold tabular">{legs.length}</dd>
            </div>
            <div>
              <dt className="text-muted">Expected lost</dt>
              <dd className="mt-0.5 font-mono font-bold tabular">{summary.expectedLegsLost?.toFixed(1) ?? "-"}</dd>
            </div>
            <div>
              <dt className="text-muted">Keep / Maybe / Cut</dt>
              <dd className="mt-0.5 font-mono font-bold tabular">
                {summary.verdictCounts.KEEP ?? 0} / {summary.verdictCounts.MAYBE ?? 0} / {summary.verdictCounts.CUT ?? 0}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center gap-2">
          <SlidersHorizontal size={17} strokeWidth={1.75} aria-hidden className="text-primary" />
          <h2 className="font-display text-lg font-semibold">How many odds do you want?</h2>
        </div>

        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Target odds presets">
          {[10, 50, 100, 150, 500].map((t) => (
            <button key={t} type="button" onClick={() => pickPreset(t)}
              className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-primary/50 hover:text-text">
              {t}
            </button>
          ))}
        </div>

        <div className="mt-3 inline-flex rounded-sm border border-line p-0.5" role="group" aria-label="Cut mode">
          {(["SAFEST", "BALANCED", "VALUE"] as const).map((m) => (
            <button key={m} type="button"
              onClick={() => { setMode(m); setIndex(frontiers[m].length - 1); }}
              aria-pressed={mode === m}
              className={cn("rounded-sm px-3 py-1.5 text-xs font-semibold capitalize transition-colors", mode === m ? "bg-primary text-primary-fg" : "text-muted hover:text-text")}>
              {m.toLowerCase()}
            </button>
          ))}
        </div>

        {points.length > 1 ? (
          <>
            <input
              type="range"
              min={0}
              max={points.length - 1}
              value={Math.min(index, points.length - 1)}
              onChange={(e) => setIndex(Number(e.target.value))}
              aria-label="Target odds"
              className="mt-4 w-full accent-[var(--primary)]"
            />
            <div className="flex justify-between text-[11px] text-muted">
              <span>{points[0]?.totalOdds.toFixed(2)}</span>
              <span>{points[points.length - 1]?.totalOdds.toFixed(2)}</span>
            </div>
          </>
        ) : (
          <p className="mt-4 text-sm text-muted">Not enough analysable legs to cut.</p>
        )}

        {point && chance && (
          <div className="mt-4 grid grid-cols-2 gap-3 rounded-md border border-line bg-bg p-4 sm:grid-cols-4">
            <div>
              <p className="text-[11px] uppercase tracking-[0.04em] text-muted">Odds</p>
              <p className="font-mono text-lg font-bold tabular">{point.totalOdds.toFixed(2)}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.04em] text-muted">Win chance</p>
              <p className="font-mono text-lg font-bold tabular text-keep">{chance.pct}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.04em] text-muted">Legs kept</p>
              <p className="font-mono text-lg font-bold tabular">{point.legIds.length}</p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-[0.04em] text-muted">Lift</p>
              <p className="font-mono text-lg font-bold tabular text-primary">{lift.toFixed(1)}x</p>
            </div>
          </div>
        )}

        <p className="mt-4 text-xs text-muted">
          {selected.size} game{selected.size === 1 ? "" : "s"} selected, {selectedOdds.toFixed(2)} odds.
        </p>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {(["sportybet", "bet9ja", "betking"] as const).map((b) => (
            <button
              key={b}
              type="button"
              aria-pressed={exportBookmaker === b}
              onClick={() => {
                setExportBookmaker(b);
                setExported(null);
              }}
              className={cn(
                "rounded-full border px-2.5 py-1 text-xs font-semibold capitalize",
                exportBookmaker === b ? "border-primary bg-primary/10 text-text" : "border-line text-muted",
              )}
            >
              {b}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void createCode()}
            disabled={creating || selected.size === 0}
            className="h-9 rounded-sm bg-primary px-3 text-xs font-semibold text-primary-fg disabled:opacity-50"
          >
            {creating ? "Building" : copied ? "Copied" : exportBookmaker === "betking" ? "Copy slip text" : "Create code"}
          </button>
        </div>
          {exportBookmaker === "betking" && (
            <p className="mt-1 text-[11px] text-muted">
              BetKing code creation needs a funded account. We copy the slip text so you can rebuild it there.
            </p>
          )}
          {exported && (
            <p className="text-xs">
              New code{" "}
              <span className="font-mono text-sm font-bold tracking-wide text-accent">{exported.code}</span>
              {exported.url && (
                <a href={exported.url} className="ml-2 font-semibold text-link">
                  open
                </a>
              )}
            </p>
          )}
          {createError && <p role="alert" className="mt-2 text-xs text-cut">{createError}</p>}
      </section>

      <section className="rounded-lg border border-line bg-surface">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="font-display text-lg font-semibold">Legs</h2>
          <button type="button" onClick={() => setSortByRisk((v) => !v)} className="text-xs font-semibold text-link">
            {sortByRisk ? "Show original order" : "Sort by risk"}
          </button>
        </div>
        <ul className="divide-y divide-line">
          {sorted.map((leg) => {
            const kept = keptIds.has(leg.legId);
            return (
              <li key={leg.legId} className={cn("px-4 py-3 transition-opacity", !kept && "opacity-45")}>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className={cn("truncate text-sm font-semibold", !kept && "line-through")}>
                      {leg.home} <span className="font-normal text-muted">vs</span> {leg.away}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted">
                      {leg.pickLabel}
                      {leg.league ? ` - ${leg.league}` : ""}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {leg.grade === "C" && (
                      <span className="text-[10px] font-bold uppercase tracking-[0.04em] text-maybe">Limited</span>
                    )}
                    <GradeBadge grade={leg.grade} />
                    <span className="font-mono text-sm font-bold tabular">{leg.odds.toFixed(2)}</span>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-3">
                  <div className="flex-1">
                    <ProbabilityMeter p={leg.pFinal ?? 0} verdict={leg.verdict} />
                  </div>
                  <VerdictChip verdict={leg.verdict} />
                  {leg.verdict !== "NA" && (
                    <label className="flex shrink-0 items-center gap-1.5 text-[10px] font-bold uppercase text-muted">
                      <input
                        type="checkbox"
                        checked={selected.has(leg.legId)}
                        onChange={() => toggleSelected(leg.legId)}
                        className="h-4 w-4 accent-[var(--primary)]"
                      />
                      In
                    </label>
                  )}
                </div>
                {leg.reason && <p className="mt-2 text-xs leading-relaxed text-muted">{leg.reason}</p>}
              </li>
            );
          })}
        </ul>
      </section>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void share()}
          disabled={sharing}
          className="inline-flex h-10 items-center gap-2 rounded-sm border border-line bg-surface px-3 text-sm font-semibold text-muted transition-colors hover:text-text disabled:opacity-60"
        >
          <Share2 size={15} strokeWidth={1.75} aria-hidden />
          {sharing ? "Creating link" : "Share this slip"}
        </button>
        <button
          type="button"
          onClick={() => void track()}
          disabled={tracking || Boolean(trackedId)}
          className="inline-flex h-10 items-center gap-2 rounded-sm border border-line bg-surface px-3 text-sm font-semibold text-muted transition-colors hover:text-text disabled:opacity-60"
        >
          <Bookmark size={15} strokeWidth={1.75} aria-hidden />
          {trackedId ? "Tracked" : tracking ? "Saving" : "Track this slip"}
        </button>
        {trackedId && (
          <a href={`/app/tracker/${trackedId}`} className="text-sm font-semibold text-link">
            View in tracker
          </a>
        )}
        {shareUrl && (
          <input
            readOnly
            value={shareUrl}
            aria-label="Share link"
            onFocus={(e) => e.target.select()}
            className="h-10 min-w-0 flex-1 rounded-sm border border-line bg-bg px-3 font-mono text-xs"
          />
        )}
      </div>

      <p className="flex items-start gap-2 px-1 text-xs leading-relaxed text-muted">
        <ShieldCheck size={14} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
        {disclaimer}
      </p>
    </div>
  );
}
