export const dynamic = "force-dynamic";

import { analyses, legAnalyses, slipLegs } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getGuestSession } from "@/lib/guest";
import { getSession } from "@/lib/session";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const session = await getSession();
  const guest = session ? null : await getGuestSession();

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, id)).limit(1);
  if (!analysis) return fail("NOT_FOUND", "Analysis not found.", 404);

  const owned = session ? analysis.user_id === session.user.id : analysis.guest_session_id === guest?.id;
  if (!owned) return fail("NOT_FOUND", "Analysis not found.", 404);

  const rows = await db
    .select({ la: legAnalyses, leg: slipLegs })
    .from(legAnalyses)
    .innerJoin(slipLegs, eq(slipLegs.id, legAnalyses.slip_leg_id))
    .where(eq(legAnalyses.analysis_id, id));

  const legs = rows.map(({ la, leg }) => ({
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
    pModel: la.p_model ? Number(la.p_model) : null,
    pMarket: la.p_market ? Number(la.p_market) : null,
    llmAdjustment: Number(la.llm_adjustment),
    fairOdds: la.fair_odds ? Number(la.fair_odds) : null,
    valueEdge: la.value_edge ? Number(la.value_edge) : null,
    grade: la.grade,
    verdict: la.verdict,
    reason: la.reason,
    riskFlags: la.risk_flags,
  }));

  const verdictCounts = { KEEP: 0, MAYBE: 0, CUT: 0, NA: 0 } as Record<string, number>;
  for (const leg of legs) verdictCounts[leg.verdict] = (verdictCounts[leg.verdict] ?? 0) + 1;

  return ok({
    id: analysis.id,
    slipId: analysis.slip_id,
    status: analysis.status,
    progress: analysis.progress,
    modelVersion: analysis.model_version,
    completedAt: analysis.completed_at?.toISOString() ?? null,
    summary: {
      totalOdds: analysis.total_odds ? Number(analysis.total_odds) : null,
      jointProbability: analysis.joint_probability ? Number(analysis.joint_probability) : null,
      expectedLegsLost: analysis.expected_legs_lost ? Number(analysis.expected_legs_lost) : null,
      legCount: legs.length,
      verdictCounts,
    },
    legs,
    disclaimer: "Probabilities are statistical estimates, not guarantees. Oddsense does not accept bets.",
  });
}
