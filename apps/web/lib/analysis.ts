import { analysisEvents, analyses, legAnalyses, slipLegs } from "@oddsense/db";
import { clampProbability, slipMetrics, verdictFor, valueEdge } from "@oddsense/engine";
import { eq } from "drizzle-orm";
import { getDb } from "./db";

const STEPS: { step: string; message: string; pct: number }[] = [
  { step: "IMPORTED", message: "Slip loaded", pct: 10 },
  { step: "MATCHED", message: "Games checked", pct: 30 },
  { step: "DATA", message: "Pulling prices", pct: 50 },
  { step: "MODEL", message: "Running the model", pct: 75 },
  { step: "DONE", message: "Done", pct: 100 },
];

function impliedFromOdds(odds: number): number {
  return clampProbability(1 / odds);
}

export async function runAnalysis(analysisId: string) {
  const db = getDb();

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, analysisId)).limit(1);
  if (!analysis) throw new Error("Analysis not found");

  await db.update(analyses).set({ status: "running", started_at: new Date(), progress: 5 }).where(eq(analyses.id, analysisId));

  const legs = await db.select().from(slipLegs).where(eq(slipLegs.slip_id, analysis.slip_id)).orderBy(slipLegs.position);

  for (const step of STEPS.slice(0, 2)) {
    await db.insert(analysisEvents).values({ analysis_id: analysisId, step: step.step, message: step.message, pct: step.pct });
  }

  const perLeg: { pFinal: number; odds: number }[] = [];

  for (const leg of legs) {
    const odds = Number(leg.odds);
    const supported = Boolean(leg.market_key);

    if (!supported) {
      await db
        .insert(legAnalyses)
        .values({
          analysis_id: analysisId,
          slip_leg_id: leg.id,
          verdict: "NA",
          reason: "This market is not supported yet, so it is left out of the maths.",
          risk_flags: ["THIN_DATA"],
        })
        .onConflictDoNothing();
      continue;
    }

    if (leg.status === "FINISHED") {
      await db
        .insert(legAnalyses)
        .values({
          analysis_id: analysisId,
          slip_leg_id: leg.id,
          verdict: "NA",
          reason: "This game has finished, so it is removed from the cut.",
          risk_flags: [],
        })
        .onConflictDoNothing();
      continue;
    }

    const pMarket = impliedFromOdds(odds);
    const pFinal = clampProbability(pMarket);
    const verdict = verdictFor(pFinal, "C");
    const reason = `The bookmaker's price implies about ${(pFinal * 100).toFixed(0)}% for this pick. Team ratings are not connected yet, so this is a market estimate with margin included.`;

    await db
      .insert(legAnalyses)
      .values({
        analysis_id: analysisId,
        slip_leg_id: leg.id,
        p_market: pMarket.toFixed(5),
        p_blend: pFinal.toFixed(5),
        p_win: pFinal.toFixed(5),
        p_push: "0",
        p_loss: (1 - pFinal).toFixed(5),
        p_final: pFinal.toFixed(5),
        fair_odds: (1 / pFinal).toFixed(3),
        value_edge: valueEdge(pFinal, odds).toFixed(4),
        grade: "C",
        verdict,
        reason,
        risk_flags: ["THIN_DATA"],
        evidence: { source: "bookmaker_odds", odds },
      })
      .onConflictDoNothing();

    perLeg.push({ pFinal, odds });
  }

  const metrics = slipMetrics(perLeg);
  const jointProbability = perLeg.length === 0 ? 0 : metrics.jointProbability;
  const totalOdds = perLeg.length === 0 ? 0 : metrics.totalOdds;
  const now = new Date();

  for (const step of STEPS.slice(2)) {
    await db.insert(analysisEvents).values({ analysis_id: analysisId, step: step.step, message: step.message, pct: step.pct });
  }

  await db
    .update(analyses)
    .set({
      status: "complete",
      progress: 100,
      completed_at: now,
      joint_probability: jointProbability.toFixed(10),
      total_odds: totalOdds.toFixed(3),
      expected_legs_lost: metrics.expectedLegsLost.toFixed(3),
      value_edge: metrics.valueEdge.toFixed(4),
    })
    .where(eq(analyses.id, analysisId));

  return { analysisId, status: "complete" as const, legCount: perLeg.length };
}
