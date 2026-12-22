import { analysisEvents, analyses, fixtures, legAnalyses, leagues, predictionLog, slipLegs, slips, teamRatings, teams } from "@oddsense/db";
import { bet9jaImplied } from "@oddsense/bookmakers";
import {
  applyContext,
  blend,
  clampProbability,
  derive1x2,
  deriveHalfTimeMarket,
  deriveMarket,
  deriveSimulatedMarket,
  deriveSpecProbability,
  h2hAdjust1x2,
  rescaleTo1x2,
  scorelineMatrix,
  slipMetrics,
  verdictFor,
  valueEdge,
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

function impliedFromOdds(odds: number): number {
  return clampProbability(1 / odds);
}

export async function runAnalysis(analysisId: string) {
  const db = getDb();

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, analysisId)).limit(1);
  if (!analysis) throw new Error("Analysis not found");

  await db.update(analyses).set({ status: "running", started_at: new Date(), progress: 5 }).where(eq(analyses.id, analysisId));

  const legs = await db.select().from(slipLegs).where(eq(slipLegs.slip_id, analysis.slip_id)).orderBy(slipLegs.position);
  const [slip] = await db.select().from(slips).where(eq(slips.id, analysis.slip_id)).limit(1);
  const slipBookmaker = slip?.bookmaker ?? null;

  for (const step of STEPS.slice(0, 2)) {
    await db.insert(analysisEvents).values({ analysis_id: analysisId, step: step.step, message: step.message, pct: step.pct });
  }

  const perLeg: { pFinal: number; odds: number }[] = [];
  const teamResultsCache = new Map<string, ProviderFixture[]>();
  const provider = getFootballProvider();

  for (const leg of legs) {
    const odds = Number(leg.odds);
    const supported = Boolean(leg.market_key);

    if (!supported) {
      const pMarketOnly = impliedFromOdds(odds);
      const verdict = verdictFor(pMarketOnly, "C");
      await db
        .insert(legAnalyses)
        .values({
          analysis_id: analysisId,
          slip_leg_id: leg.id,
          p_market: pMarketOnly.toFixed(5),
          p_blend: pMarketOnly.toFixed(5),
          p_win: pMarketOnly.toFixed(5),
          p_push: "0",
          p_loss: (1 - pMarketOnly).toFixed(5),
          p_final: pMarketOnly.toFixed(5),
          fair_odds: (1 / pMarketOnly).toFixed(3),
          value_edge: valueEdge(pMarketOnly, odds).toFixed(4),
          grade: "C",
          verdict,
          reason: "This market is not in the model yet, so this is only the bookmaker's implied price, margin included.",
          risk_flags: ["THIN_DATA"],
          evidence: { source: "bookmaker_odds", odds },
        })
        .onConflictDoNothing();
      perLeg.push({ pFinal: pMarketOnly, odds });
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
      let finalMatrix = matrix;
      let h2hSummary: { n: number; homeWins: number; draws: number; awayWins: number } | null = null;
      let restSummary: { home?: number; away?: number } | null = null;

      try {
        const [league] = await db.select().from(leagues).where(eq(leagues.id, fixture!.league_id)).limit(1);
        const [homeTeam] = await db.select().from(teams).where(eq(teams.id, fixture!.home_team_id)).limit(1);
        const [awayTeam] = await db.select().from(teams).where(eq(teams.id, fixture!.away_team_id)).limit(1);

        if (league && homeTeam && awayTeam && !league.provider_id.startsWith("pending:") && provider.teamResults) {
          const fetchTeam = async (id: string) => {
            const cacheKey = `${league.provider_id}:${id}`;
            const cached = teamResultsCache.get(cacheKey);
            if (cached) return cached;
            const rows = await provider.teamResults!(league.provider_id, id);
            teamResultsCache.set(cacheKey, rows);
            return rows;
          };

          const [homeGames, awayGames] = await Promise.all([
            fetchTeam(homeTeam.provider_id),
            fetchTeam(awayTeam.provider_id),
          ]);
          const awayIds = new Set(awayGames.map((g) => g.providerId));

          const kickoffMs = leg.kickoff_at ? new Date(leg.kickoff_at).getTime() : null;
          const restFor = (games: ProviderFixture[], teamId: string) => {
            if (!kickoffMs) return undefined;
            const past = games
              .filter((g) => (g.homeTeam.id === teamId || g.awayTeam.id === teamId) && new Date(g.kickoffAt).getTime() < kickoffMs)
              .map((g) => new Date(g.kickoffAt).getTime())
              .sort((a, b) => b - a);
            return past[0] ? (kickoffMs - past[0]) / 86_400_000 : undefined;
          };
          const restHome = restFor(homeGames, homeTeam.provider_id);
          const restAway = restFor(awayGames, awayTeam.provider_id);
          restSummary = { home: restHome, away: restAway };
          if (restHome !== undefined || restAway !== undefined) {
            const ctx = applyContext(lh, la, { restDaysHome: restHome, restDaysAway: restAway });
            if (ctx.lambdaHome !== lh || ctx.lambdaAway !== la) {
              finalMatrix = scorelineMatrix(ctx.lambdaHome, ctx.lambdaAway, rho);
            }
          }

          const meetings = homeGames
            .filter((g) => awayIds.has(g.providerId) && g.homeGoals !== undefined && g.awayGoals !== undefined)
            .slice(0, 10);

          if (meetings.length >= 3) {
            let homeWins = 0;
            let draws = 0;
            let awayWins = 0;
            for (const m of meetings) {
              const atHome = m.homeTeam.id === homeTeam.provider_id;
              const scored = atHome ? m.homeGoals! : m.awayGoals!;
              const conceded = atHome ? m.awayGoals! : m.homeGoals!;
              if (scored > conceded) homeWins++;
              else if (scored === conceded) draws++;
              else awayWins++;
            }
            h2hSummary = { n: meetings.length, homeWins, draws, awayWins };
            finalMatrix = rescaleTo1x2(finalMatrix, h2hAdjust1x2(derive1x2(finalMatrix), h2hSummary));
          }
        }
      } catch {
        // h2h is optional
      }

      const key = leg.market_key!;
      const simulated = /^(1UP|2UP|HTUP|EG):/.test(key) ? deriveSimulatedMarket(lh, la, key, 20000, finalMatrix) : null;
      const market =
        simulated !== null
          ? { win: simulated, push: 0, loss: 1 - simulated }
          : key.startsWith("HT:")
            ? deriveHalfTimeMarket(lh, la, rho, key)
            : deriveMarket(finalMatrix, key) ??
              (() => {
                const p = deriveSpecProbability(finalMatrix, key);
                return p === null ? null : { win: p, push: 0, loss: 1 - p };
              })();

      if (market) {
        const pModelLeg = clampProbability(market.win + market.push);
        const minMatches = Math.min(homeRating.matches_used, awayRating.matches_used);
        const grade = minMatches >= 25 ? "A" : minMatches >= 12 ? "B" : "C";

        let pMarketExtra: number | null = null;
        if (slipBookmaker === "bet9ja" && leg.external_event_id) {
          try {
            pMarketExtra = await bet9jaImplied(leg.external_event_id, leg.market_key!);
          } catch {
            pMarketExtra = null;
          }
        }

        const pFinalValue = clampProbability(pMarketExtra !== null ? blend(pModelLeg, pMarketExtra, grade) : pModelLeg);
        const verdict = verdictFor(pFinalValue, grade);
        const reason = `${leg.home_raw} vs ${leg.away_raw}: the model rates this pick at ${(pModelLeg * 100).toFixed(0)}%${pMarketExtra !== null ? `, the market at ${(pMarketExtra * 100).toFixed(0)}%` : ""} from this season's results, home or away strength and the scoreline model.`;

        await db
          .insert(legAnalyses)
          .values({
            analysis_id: analysisId,
            slip_leg_id: leg.id,
            p_model: market.win.toFixed(5),
            p_market: pMarketExtra !== null ? pMarketExtra.toFixed(5) : undefined,
            p_blend: pFinalValue.toFixed(5),
            p_win: market.win.toFixed(5),
            p_push: market.push.toFixed(5),
            p_loss: market.loss.toFixed(5),
            p_final: pFinalValue.toFixed(5),
            fair_odds: (1 / pFinalValue).toFixed(3),
            value_edge: valueEdge(pFinalValue, odds).toFixed(4),
            grade,
            verdict,
            reason,
            risk_flags: grade === "C" ? ["THIN_DATA"] : [],
            evidence: { source: "team_ratings", lambdaHome: lh.toFixed(3), lambdaAway: la.toFixed(3), matches: minMatches, h2h: h2hSummary, rest: restSummary },
          })
          .onConflictDoNothing();

        perLeg.push({ pFinal: pFinalValue, odds });

        if (leg.fixture_id && leg.kickoff_at && leg.kickoff_at > new Date()) {
          await db
            .insert(predictionLog)
            .values({
              fixture_id: leg.fixture_id,
              market_key: leg.market_key!,
              pick_key: leg.pick_key ?? leg.market_key!,
              model_version: analysis.model_version,
              p_model: market.win.toFixed(5),
              p_market: pMarketExtra !== null ? pMarketExtra.toFixed(5) : undefined,
              p_final: pFinalValue.toFixed(5),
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
    const missing = !fixture
      ? "This game is not matched to a fixture"
      : !homeRating || !awayRating
        ? "This league or team has no rating yet"
        : "This market has no model figure";
    const reason = `${missing}, so this is only the bookmaker's implied price (${(pFinal * 100).toFixed(0)}%), margin included.`;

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
