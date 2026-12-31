export const dynamic = "force-dynamic";

import { fixtures, jobRuns, leagues, predictionLog, trackedLegs, trackedSlips } from "@oddsense/db";
import { settleMarket } from "@oddsense/engine";
import { eq, inArray } from "drizzle-orm";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getFootballProvider } from "@/lib/football";

type FixtureRow = typeof fixtures.$inferSelect;
type LeagueRow = typeof leagues.$inferSelect;
type TrackedLegRow = typeof trackedLegs.$inferSelect;
type PredictionRow = typeof predictionLog.$inferSelect;

function legReturnFactor(outcome: string, odds: number): number {
  switch (outcome) {
    case "WON":
      return odds;
    case "HALF_WON":
      return (odds + 1) / 2;
    case "PUSH":
    case "VOID":
      return 1;
    case "HALF_LOST":
      return 0.5;
    case "LOST":
      return 0;
    default:
      throw new Error(`Cannot calculate return for outcome: ${outcome}`);
  }
}

function slipStatus(
  legs: TrackedLegRow[],
): "WON" | "LOST" | "PUSH" | "PARTIAL" | "VOID" {
  if (legs.length === 0) return "VOID";

  if (legs.every((leg) => leg.outcome === "VOID")) {
    return "VOID";
  }

  const returnFactor = legs.reduce(
    (factor, leg) =>
      factor * legReturnFactor(leg.outcome, Number(leg.odds)),
    1,
  );

  if (returnFactor <= 0) return "LOST";
  if (Math.abs(returnFactor - 1) < 1e-9) return "PUSH";
  if (returnFactor < 1) return "PARTIAL";

  return "WON";
}

export async function POST(request: Request) {
  if (!env.CRON_SECRET) {
    return fail("UPSTREAM_UNAVAILABLE", "CRON_SECRET is not configured.", 503);
  }

  if (request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return fail("FORBIDDEN", "Bad cron secret.", 403);
  }

  const db = getDb();
  const provider = getFootballProvider();
  const [run] = await db
    .insert(jobRuns)
    .values({ job: "settle", status: "running" })
    .returning();

  let settled = 0;
  let predictionsSettled = 0;
  let checked = 0;
  const touchedSlips = new Set<string>();

  try {
    const pendingLegs = await db
      .select({ leg: trackedLegs, fixture: fixtures, league: leagues })
      .from(trackedLegs)
      .innerJoin(fixtures, eq(fixtures.id, trackedLegs.fixture_id))
      .innerJoin(leagues, eq(leagues.id, fixtures.league_id))
      .where(eq(trackedLegs.outcome, "PENDING"));

    const pendingPredictions = await db
      .select({ pred: predictionLog, fixture: fixtures, league: leagues })
      .from(predictionLog)
      .innerJoin(fixtures, eq(fixtures.id, predictionLog.fixture_id))
      .innerJoin(leagues, eq(leagues.id, fixtures.league_id))
      .where(eq(predictionLog.outcome, "PENDING"));

    const groups = new Map<
      string,
      {
        fixture: FixtureRow;
        league: LeagueRow;
        legs: TrackedLegRow[];
        predictions: PredictionRow[];
      }
    >();

    for (const row of pendingLegs) {
      const group = groups.get(row.fixture.id) ?? {
        fixture: row.fixture,
        league: row.league,
        legs: [],
        predictions: [],
      };

      group.legs.push(row.leg);
      groups.set(row.fixture.id, group);
    }

    for (const row of pendingPredictions) {
      const group = groups.get(row.fixture.id) ?? {
        fixture: row.fixture,
        league: row.league,
        legs: [],
        predictions: [],
      };

      group.predictions.push(row.pred);
      groups.set(row.fixture.id, group);
    }

    for (const group of groups.values()) {
      checked++;

      try {
        const pf = await provider.fixture(
          `${group.league.provider_id}:${group.fixture.provider_id}`,
        );

        if (
          !pf ||
          pf.status !== "FT" ||
          pf.homeGoals === undefined ||
          pf.awayGoals === undefined
        ) {
          continue;
        }

        const timeline = provider.matchGoals
          ? await provider
              .matchGoals(group.league.provider_id, group.fixture.provider_id)
              .catch(() => [])
          : [];

        for (const leg of group.legs) {
          const outcome = settleMarket(
            leg.market_key ?? "",
            leg.pick_key,
            pf.homeGoals,
            pf.awayGoals,
            undefined,
            timeline,
          );

          if (!outcome) continue;

          await db
            .update(trackedLegs)
            .set({ outcome, settled_at: new Date() })
            .where(eq(trackedLegs.id, leg.id));

          settled++;
          touchedSlips.add(leg.tracked_slip_id);
        }

        for (const pred of group.predictions) {
          const outcome = settleMarket(
            pred.market_key,
            pred.pick_key,
            pf.homeGoals,
            pf.awayGoals,
            undefined,
            timeline,
          );

          if (!outcome) continue;

          await db
            .update(predictionLog)
            .set({ outcome, settled_at: new Date() })
            .where(eq(predictionLog.id, pred.id));

          predictionsSettled++;
        }
      } catch {
        // One bad fixture must not stop the run.
      }
    }

    for (const slipId of touchedSlips) {
      const legs = await db
        .select()
        .from(trackedLegs)
        .where(eq(trackedLegs.tracked_slip_id, slipId));

      if (legs.some((leg) => leg.outcome === "PENDING")) {
        continue;
      }

      const status = slipStatus(legs);

      await db
        .update(trackedSlips)
        .set({
          status,
          settled_at: new Date(),
        })
        .where(eq(trackedSlips.id, slipId));
    }

    await db
      .update(jobRuns)
      .set({
        status: "ok",
        finished_at: new Date(),
        stats: {
          checked,
          settled,
          predictionsSettled,
          slips: touchedSlips.size,
        },
      })
      .where(eq(jobRuns.id, run!.id));

    return ok({
      checked,
      settled,
      predictionsSettled,
      slips: touchedSlips.size,
    });
  } catch (error) {
    await db
      .update(jobRuns)
      .set({
        status: "failed",
        finished_at: new Date(),
        error: (error as Error).message,
      })
      .where(eq(jobRuns.id, run!.id));

    return fail("INTERNAL", "Settlement run failed.", 500);
  }
}

export async function GET() {
  const rows = await getDb()
    .select()
    .from(jobRuns)
    .where(inArray(jobRuns.job, ["settle"]))
    .limit(10);

  return ok(
    rows.map((row) => ({
      id: row.id,
      status: row.status,
      startedAt: row.started_at.toISOString(),
      stats: row.stats,
    })),
  );
}
