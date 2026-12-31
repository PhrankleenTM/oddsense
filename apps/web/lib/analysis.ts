import {
  analysisEvents,
  analyses,
  fixtures,
  legAnalyses,
  leagues,
  predictionLog,
  slipLegs,
  slips,
  teamRatings,
  teams,
} from "@oddsense/db";
import { bet9jaImplied } from "@oddsense/bookmakers";
import {
  applyContext,
  clampProbability,
  derive1x2,
  deriveHalfTimeMarket,
  deriveMarket,
  deriveSimulatedMarket,
  deriveSpecProbability,
  fairOddsForSettlement,
  h2hAdjust1x2,
  rescaleTo1x2,
  scorelineMatrix,
  slipMetrics,
  valueEdgeForSettlement,
  verdictFor,
} from "@oddsense/engine";
import { and, desc, eq } from "drizzle-orm";
import type { ProviderFixture } from "@oddsense/football-data";
import { getDb } from "./db";
import { getFootballProvider } from "./football";

const STEPS: { step: string; message: string; pct: number }[] = [
  { step: "IMPORTED", message: "Slip loaded", pct: 10 },
  { step: "MATCHED", message: "Games checked", pct: 30 },
  { step: "DATA", message: "Pulling prices", pct: 50 },
  { step: "MODEL", message: "Running the model", pct: 75 },
  { step: "DONE", message: "Done", pct: 100 },
];

export async function runAnalysis(analysisId: string) {
  const db = getDb();

  const [analysis] = await db
    .select()
    .from(analyses)
    .where(eq(analyses.id, analysisId))
    .limit(1);

  if (!analysis) throw new Error("Analysis not found");

  await db
    .update(analyses)
    .set({
      status: "running",
      started_at: new Date(),
      progress: 5,
    })
    .where(eq(analyses.id, analysisId));

  const legs = await db
    .select()
    .from(slipLegs)
    .where(eq(slipLegs.slip_id, analysis.slip_id))
    .orderBy(slipLegs.position);

  const [slip] = await db
    .select()
    .from(slips)
    .where(eq(slips.id, analysis.slip_id))
    .limit(1);

  const slipBookmaker = slip?.bookmaker ?? null;

  for (const step of STEPS.slice(0, 2)) {
    await db.insert(analysisEvents).values({
      analysis_id: analysisId,
      step: step.step,
      message: step.message,
      pct: step.pct,
    });
  }

  // Only genuine model predictions enter these metrics.
  const perLeg: {
    pFinal: number;
    pHalfWin: number;
    pPush: number;
    pHalfLoss: number;
    pLoss: number;
    odds: number;
  }[] = [];

  // Total slip odds remain separate from model prediction metrics.
  const activeLegs = legs.filter((leg) => leg.status !== "FINISHED");

  const totalSlipOdds = activeLegs.reduce(
    (acc, leg) => acc * Number(leg.odds),
    1,
  );

  const teamResultsCache = new Map<string, ProviderFixture[]>();
  const provider = getFootballProvider();

  for (const leg of legs) {
    const odds = Number(leg.odds);
    const supported = Boolean(leg.market_key);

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

    // Unsupported markets must never be presented as model predictions.
    if (!supported) {
      await db
        .insert(legAnalyses)
        .values({
          analysis_id: analysisId,
          slip_leg_id: leg.id,
          p_model: null,
          p_market: null,
          p_blend: null,
          p_win: null,
          p_half_win: null,
          p_push: null,
          p_half_loss: null,
          p_loss: null,
          p_final: null,
          fair_odds: null,
          value_edge: null,
          grade: "C",
          verdict: "NA",
          reason:
            "This market is not supported by the independent model yet. No model probability is available.",
          risk_flags: ["THIN_DATA"],
          evidence: {
            source: "unsupported_market",
            odds,
          },
        })
        .onConflictDoNothing();

      continue;
    }

    const [fixture] = leg.fixture_id
      ? await db
          .select()
          .from(fixtures)
          .where(eq(fixtures.id, leg.fixture_id))
          .limit(1)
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

    if (homeRating && awayRating && fixture) {
      const mu = Number(homeRating.league_mu);
      const homeAdv = Number(homeRating.league_home_adv);
      const rho = Number(homeRating.league_rho);

      const lh = Math.min(
        10,
        Math.exp(
          mu +
            homeAdv +
            Number(homeRating.attack) -
            Number(awayRating.defence),
        ),
      );

      const la = Math.min(
        10,
        Math.exp(
          mu +
            Number(awayRating.attack) -
            Number(homeRating.defence),
        ),
      );

      const matrix = scorelineMatrix(lh, la, rho);
      let finalMatrix = matrix;

      let h2hSummary: {
        n: number;
        homeWins: number;
        draws: number;
        awayWins: number;
      } | null = null;

      let restSummary: { home?: number; away?: number } | null = null;

      try {
        const [league] = await db
          .select()
          .from(leagues)
          .where(eq(leagues.id, fixture.league_id))
          .limit(1);

        const [homeTeam] = await db
          .select()
          .from(teams)
          .where(eq(teams.id, fixture.home_team_id))
          .limit(1);

        const [awayTeam] = await db
          .select()
          .from(teams)
          .where(eq(teams.id, fixture.away_team_id))
          .limit(1);

        if (
          league &&
          homeTeam &&
          awayTeam &&
          !league.provider_id.startsWith("pending:") &&
          provider.teamResults
        ) {
          const fetchTeam = async (id: string) => {
            const cacheKey = `${league.provider_id}:${id}`;
            const cached = teamResultsCache.get(cacheKey);

            if (cached) return cached;

            const rows = await provider.teamResults!(
              league.provider_id,
              id,
            );

            teamResultsCache.set(cacheKey, rows);
            return rows;
          };

          const [homeGames, awayGames] = await Promise.all([
            fetchTeam(homeTeam.provider_id),
            fetchTeam(awayTeam.provider_id),
          ]);

          const awayIds = new Set(
            awayGames.map((game) => game.providerId),
          );

          const kickoffMs = leg.kickoff_at
            ? new Date(leg.kickoff_at).getTime()
            : null;

          const restFor = (
            games: ProviderFixture[],
            teamId: string,
          ) => {
            if (!kickoffMs) return undefined;

            const past = games
              .filter(
                (game) =>
                  (game.homeTeam.id === teamId ||
                    game.awayTeam.id === teamId) &&
                  new Date(game.kickoffAt).getTime() < kickoffMs,
              )
              .map((game) =>
                new Date(game.kickoffAt).getTime(),
              )
              .sort((a, b) => b - a);

            return past[0]
              ? (kickoffMs - past[0]) / 86_400_000
              : undefined;
          };

          const restHome = restFor(
            homeGames,
            homeTeam.provider_id,
          );

          const restAway = restFor(
            awayGames,
            awayTeam.provider_id,
          );

          restSummary = {
            home: restHome,
            away: restAway,
          };

          if (
            restHome !== undefined ||
            restAway !== undefined
          ) {
            const ctx = applyContext(lh, la, {
              restDaysHome: restHome,
              restDaysAway: restAway,
            });

            if (
              ctx.lambdaHome !== lh ||
              ctx.lambdaAway !== la
            ) {
              finalMatrix = scorelineMatrix(
                ctx.lambdaHome,
                ctx.lambdaAway,
                rho,
              );
            }
          }

          const meetings = homeGames
            .filter(
              (game) =>
                awayIds.has(game.providerId) &&
                game.homeGoals !== undefined &&
                game.awayGoals !== undefined,
            )
            .slice(0, 10);

          if (meetings.length >= 3) {
            let homeWins = 0;
            let draws = 0;
            let awayWins = 0;

            for (const meeting of meetings) {
              const atHome =
                meeting.homeTeam.id === homeTeam.provider_id;

              const scored = atHome
                ? meeting.homeGoals!
                : meeting.awayGoals!;

              const conceded = atHome
                ? meeting.awayGoals!
                : meeting.homeGoals!;

              if (scored > conceded) homeWins++;
              else if (scored === conceded) draws++;
              else awayWins++;
            }

            h2hSummary = {
              n: meetings.length,
              homeWins,
              draws,
              awayWins,
            };

            finalMatrix = rescaleTo1x2(
              finalMatrix,
              h2hAdjust1x2(
                derive1x2(finalMatrix),
                h2hSummary,
              ),
            );
          }
        }
      } catch {
        // Rest and H2H context are optional.
      }

      const key = leg.market_key!;

      const simulated = /^(1UP|2UP|HTUP|EG):/.test(key)
        ? deriveSimulatedMarket(
            lh,
            la,
            key,
            20000,
            finalMatrix,
          )
        : null;

      const market =
        simulated !== null
          ? {
              win: simulated,
              halfWin: 0,
              push: 0,
              halfLoss: 0,
              loss: 1 - simulated,
            }
          : key.startsWith("HT:")
            ? deriveHalfTimeMarket(lh, la, rho, key)
            : deriveMarket(finalMatrix, key) ??
              (() => {
                const p = deriveSpecProbability(
                  finalMatrix,
                  key,
                );

                return p === null
                  ? null
                  : {
                      win: p,
                      halfWin: 0,
                      push: 0,
                      halfLoss: 0,
                      loss: 1 - p,
                    };
              })();

      if (market) {
        // These are unconditional settlement probabilities.
        const pModelWin = market.win;
        const pHalfWin = market.halfWin;
        const pPush = market.push;
        const pHalfLoss = market.halfLoss;
        const pLoss = market.loss;

        const minMatches = Math.min(
          homeRating.matches_used,
          awayRating.matches_used,
        );

        const grade =
          minMatches >= 25
            ? "A"
            : minMatches >= 12
              ? "B"
              : "C";

        // Bookmaker data is retained separately.
        // It never enters the independent model probability.
        let pMarketExtra: number | null = null;

        if (
          slipBookmaker === "bet9ja" &&
          leg.external_event_id
        ) {
          try {
            pMarketExtra = await bet9jaImplied(
              leg.external_event_id,
              key,
            );
          } catch {
            pMarketExtra = null;
          }
        }

        const verdict = verdictFor(
          pModelWin,
          grade,
        );

        const fairOdds = fairOddsForSettlement(
          pModelWin,
          pPush,
          pHalfWin,
          pHalfLoss,
          pLoss,
        );

        const edge = valueEdgeForSettlement(
          pModelWin,
          pHalfWin,
          pPush,
          pHalfLoss,
          pLoss,
          odds,
        );

        const reason =
          `${leg.home_raw} vs ${leg.away_raw}: ` +
          `the independent model estimates a ` +
          `${(pModelWin * 100).toFixed(1)}% full-win probability, ` +
          `${(pHalfWin * 100).toFixed(1)}% half-win probability, ` +
          `${(pPush * 100).toFixed(1)}% full-push probability, ` +
          `${(pHalfLoss * 100).toFixed(1)}% half-loss probability and ` +
          `${(pLoss * 100).toFixed(1)}% full-loss probability` +
          (
            pMarketExtra !== null
              ? `. The separately de-vigged bookmaker benchmark is ${(pMarketExtra * 100).toFixed(1)}%`
              : ""
          ) +
          ".";

        await db
          .insert(legAnalyses)
          .values({
            analysis_id: analysisId,
            slip_leg_id: leg.id,
            p_model: pModelWin.toFixed(5),
            p_market:
              pMarketExtra !== null
                ? pMarketExtra.toFixed(5)
                : null,
            // Legacy column retained for compatibility.
            // It now mirrors the independent model.
            p_blend: pModelWin.toFixed(5),
            p_win: pModelWin.toFixed(5),
            p_half_win: pHalfWin.toFixed(5),
            p_push: pPush.toFixed(5),
            p_half_loss: pHalfLoss.toFixed(5),
            p_loss: pLoss.toFixed(5),
            p_final: pModelWin.toFixed(5),
            fair_odds: Number.isFinite(fairOdds)
              ? fairOdds.toFixed(3)
              : null,
            value_edge: Number.isFinite(edge)
              ? edge.toFixed(4)
              : null,
            grade,
            verdict,
            reason,
            risk_flags: grade === "C"
              ? ["THIN_DATA"]
              : [],
            evidence: {
              source: "team_ratings",
              lambdaHome: lh.toFixed(3),
              lambdaAway: la.toFixed(3),
              matches: minMatches,
              h2h: h2hSummary,
              rest: restSummary,
            },
          })
          .onConflictDoNothing();

        perLeg.push({
          pFinal: pModelWin,
          pHalfWin,
          pPush,
          pHalfLoss,
          pLoss,
          odds,
        });

        if (
          leg.fixture_id &&
          leg.kickoff_at &&
          leg.kickoff_at > new Date()
        ) {
          await db
            .insert(predictionLog)
            .values({
              fixture_id: leg.fixture_id,
              market_key: key,
              pick_key: leg.pick_key ?? key,
              model_version: analysis.model_version,
              p_model: pModelWin.toFixed(5),
              p_market:
                pMarketExtra !== null
                  ? pMarketExtra.toFixed(5)
                  : null,
              p_final: pModelWin.toFixed(5),
              p_half_win: pHalfWin.toFixed(5),
              p_push: pPush.toFixed(5),
              p_half_loss: pHalfLoss.toFixed(5),
              p_loss: pLoss.toFixed(5),
              grade,
              verdict,
              kickoff_at: leg.kickoff_at,
            })
            .onConflictDoNothing();
        }

        continue;
      }
    }

    // No independent model prediction is available.
    // Do not substitute bookmaker implied probability.
    const missing = !fixture
      ? "This game is not matched to a fixture"
      : !homeRating || !awayRating
        ? "This league or team has no rating yet"
        : "This market has no model figure";

    const reason =
      `${missing}. No independent model probability is available, ` +
      "so this selection is excluded from model metrics and cut optimisation.";

    await db
      .insert(legAnalyses)
      .values({
        analysis_id: analysisId,
        slip_leg_id: leg.id,
        p_model: null,
        p_market: null,
        p_blend: null,
        p_win: null,
          p_half_win: null,
          p_push: null,
          p_half_loss: null,
          p_loss: null,
        p_final: null,
        fair_odds: null,
        value_edge: null,
        grade: "C",
        verdict: "NA",
        reason,
        risk_flags: ["THIN_DATA"],
        evidence: {
          source: "unavailable_model_prediction",
          odds,
        },
      })
      .onConflictDoNothing();
  }

  const metrics = slipMetrics(perLeg);

  const jointProbability =
    perLeg.length === 0
      ? 0
      : metrics.jointProbability;

  const totalOdds =
    activeLegs.length === 0
      ? 0
      : totalSlipOdds;

  const now = new Date();

  for (const step of STEPS.slice(2)) {
    await db.insert(analysisEvents).values({
      analysis_id: analysisId,
      step: step.step,
      message: step.message,
      pct: step.pct,
    });
  }

  await db
    .update(analyses)
    .set({
      status: "complete",
      progress: 100,
      completed_at: now,
      joint_probability: jointProbability.toFixed(10),
      total_odds: totalOdds.toFixed(3),
      expected_legs_lost:
        metrics.expectedLegsLost.toFixed(3),
      value_edge: metrics.valueEdge.toFixed(4),
    })
    .where(eq(analyses.id, analysisId));

  return {
    analysisId,
    status: "complete" as const,
    legCount: perLeg.length,
  };
}
