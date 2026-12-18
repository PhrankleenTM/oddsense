import { analysisEvents, analyses, fixtures, legAnalyses, predictionLog, slipLegs, teamRatings } from "@oddsense/db";
import { clampProbability, deriveHalfTimeMarket, deriveMarket, scorelineMatrix, slipMetrics, verdictFor, valueEdge } from "@oddsense/engine";
import { and, desc, eq } from "drizzle-orm";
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

    const [fixture] = leg.fixture_id
      ? await db.select().from(fixtures).where(eq(fixtures.id, leg.fixture_id)).limit(1)
      : [];

    const homeRating = fixture
      ? (
          await db
            .select()
            .from(teamRatings)
            .where(
              and(
                eq(teamRatings.league_id, fixture.league_id),
                eq(teamRatings.team_id, fixture.home_team_id),
                eq(teamRatings.model_version, analysis.model_version),
              ),
            )
            .orderBy(desc(teamRatings.fitted_at))
            .limit(1)
        )[0]
      : undefined;

    const awayRating = fixture
      ? (
          await db
            .select()
            .from(teamRatings)
            .where(
              and(
                eq(teamRatings.league_id, fixture.league_id),
                eq(teamRatings.team_id, fixture.away_team_id),
                eq(teamRatings.model_version, analysis.model_version),
              ),
            )
            .orderBy(desc(teamRatings.fitted_at))
            .limit(1)
        )[0]
      : undefined;

    if (homeRating && awayRating) {
      const mu = Number(homeRating.league_mu);
      const homeAdv = Number(homeRating.league_home_adv);
      const rho = Number(homeRating.league_rho);
      const lh = Math.min(10, Math.exp(mu + homeAdv + Number(homeRating.attack) - Number(awayRating.defence)));
      const la = Math.min(10, Math.exp(mu + Number(awayRating.attack) - Number(homeRating.defence)));
      const matrix = scorelineMatrix(lh, la, rho);
      const market = leg.market_key!.startsWith("HT:")
        ? deriveHalfTimeMarket(lh, la, rho, leg.market_key!)
        : deriveMarket(matrix, leg.market_key!);

      if (market) {
        const pLeg = clampProbability(market.win + market.push);
        const minMatches = Math.min(homeRating.matches_used, awayRating.matches_used);
        const grade = minMatches >= 25 ? "A" : minMatches >= 12 ? "B" : "C";
        const verdict = verdictFor(pLeg, grade);
        const reason = `${leg.home_raw} vs ${leg.away_raw}: the model rates this pick at ${(pLeg * 100).toFixed(0)}% from this season's results, home or away strength and the scoreline model.`;

        await db
          .insert(legAnalyses)
          .values({
            analysis_id: analysisId,
            slip_leg_id: leg.id,
            p_model: market.win.toFixed(5),
            p_blend: pLeg.toFixed(5),
            p_win: market.win.toFixed(5),
            p_push: market.push.toFixed(5),
            p_loss: market.loss.toFixed(5),
            p_final: pLeg.toFixed(5),
            fair_odds: (1 / pLeg).toFixed(3),
            value_edge: valueEdge(pLeg, odds).toFixed(4),
            grade,
            verdict,
            reason,
            risk_flags: grade === "C" ? ["THIN_DATA"] : [],
            evidence: { source: "team_ratings", lambdaHome: lh.toFixed(3), lambdaAway: la.toFixed(3), matches: minMatches },
          })
          .onConflictDoNothing();

        perLeg.push({ pFinal: pLeg, odds });

        if (leg.fixture_id && leg.kickoff_at && leg.kickoff_at > new Date()) {
          await db
            .insert(predictionLog)
            .values({
              fixture_id: leg.fixture_id,
              market_key: leg.market_key!,
              pick_key: leg.pick_key ?? leg.market_key!,
              model_version: analysis.model_version,
              p_model: market.win.toFixed(5),
              p_final: pLeg.toFixed(5),
              grade,
              verdict,
              kickoff_at: leg.kickoff_at,
            })
            .onConflictDoNothing();
        }
        continue;
      }
    }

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

    if (leg.fixture_id && leg.kickoff_at && leg.kickoff_at > new Date()) {
      await db
        .insert(predictionLog)
        .values({
          fixture_id: leg.fixture_id,
          market_key: leg.market_key!,
          pick_key: leg.pick_key ?? leg.market_key!,
          model_version: analysis.model_version,
          p_market: pMarket.toFixed(5),
          p_final: pFinal.toFixed(5),
          grade: "C",
          verdict,
          kickoff_at: leg.kickoff_at,
        })
        .onConflictDoNothing();
    }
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
