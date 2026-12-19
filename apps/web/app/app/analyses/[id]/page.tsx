import { analyses, legAnalyses, slipLegs } from "@oddsense/db";
import { optimizeCut, type OptimizerLeg } from "@oddsense/engine";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { ResultsView, type Mode, type ResultLeg } from "@/components/results-view";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

export default async function AnalysisPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession();
  const db = getDb();

  const [analysis] = await db
    .select()
    .from(analyses)
    .where(and(eq(analyses.id, id), eq(analyses.user_id, session.user.id)))
    .limit(1);
  if (!analysis) notFound();

  const rows = await db
    .select({ la: legAnalyses, leg: slipLegs })
    .from(legAnalyses)
    .innerJoin(slipLegs, eq(slipLegs.id, legAnalyses.slip_leg_id))
    .where(eq(legAnalyses.analysis_id, id))
    .orderBy(slipLegs.position);

  const legs: ResultLeg[] = rows.map(({ la, leg }) => ({
    legId: leg.id,
    position: leg.position,
    home: leg.home_raw,
    away: leg.away_raw,
    league: leg.league_raw,
    kickoffAt: leg.kickoff_at?.toISOString() ?? null,
    marketKey: leg.market_key,
    pickLabel: leg.pick_label_raw,
    odds: Number(leg.odds),
    pFinal: la.p_final ? Number(la.p_final) : null,
    grade: la.grade,
    verdict: la.verdict,
    reason: la.reason,
  }));

  const cutLegs: OptimizerLeg[] = legs
    .filter((l): l is ResultLeg & { pFinal: number } => l.pFinal !== null && l.verdict !== "NA")
    .map((l) => ({
      id: l.legId,
      p: l.pFinal,
      odds: l.odds,
      verdict: l.verdict,
      grade: l.grade ?? undefined,
      kickoff: l.kickoffAt ?? undefined,
    }));

  const modes: Mode[] = ["SAFEST", "BALANCED", "VALUE"];
  const frontiers = Object.fromEntries(
    modes.map((mode) => [
      mode,
      cutLegs.length > 0
        ? optimizeCut(cutLegs, { targetMin: 1.01, mode, frontierPoints: 60 }).frontier
        : [],
    ]),
  ) as Record<Mode, ReturnType<typeof optimizeCut>["frontier"]>;

  const verdictCounts = { KEEP: 0, MAYBE: 0, CUT: 0, NA: 0 } as Record<string, number>;
  for (const leg of legs) verdictCounts[leg.verdict] = (verdictCounts[leg.verdict] ?? 0) + 1;

  return (
    <ResultsView
      analysisId={analysis.id}
      summary={{
        totalOdds: analysis.total_odds ? Number(analysis.total_odds) : null,
        jointProbability: analysis.joint_probability ? Number(analysis.joint_probability) : null,
        expectedLegsLost: analysis.expected_legs_lost ? Number(analysis.expected_legs_lost) : null,
        verdictCounts,
      }}
      legs={legs}
      frontiers={frontiers}
      disclaimer="Probabilities are statistical estimates, not guarantees. Oddsense does not accept bets."
    />
  );
}
