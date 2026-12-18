import { fixtures, jobRuns, leagues, trackedLegs, trackedSlips } from "@oddsense/db";
import { settleMarket } from "@oddsense/engine";
import { eq, inArray } from "drizzle-orm";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";
import { getFootballProvider } from "@/lib/football";

export async function POST(request: Request) {
  if (!env.CRON_SECRET) {
    return fail("UPSTREAM_UNAVAILABLE", "CRON_SECRET is not configured.", 503);
  }
  if (request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return fail("FORBIDDEN", "Bad cron secret.", 403);
  }

  const db = getDb();
  const provider = getFootballProvider();
  const [run] = await db.insert(jobRuns).values({ job: "settle", status: "running" }).returning();

  let settled = 0;
  let checked = 0;
  const touchedSlips = new Set<string>();

  try {
    const pending = await db
      .select({ leg: trackedLegs, fixture: fixtures, league: leagues })
      .from(trackedLegs)
      .innerJoin(fixtures, eq(fixtures.id, trackedLegs.fixture_id))
      .innerJoin(leagues, eq(leagues.id, fixtures.league_id))
      .where(eq(trackedLegs.outcome, "PENDING"));

    const byFixture = new Map<string, typeof pending>();
    for (const row of pending) {
      const list = byFixture.get(row.fixture.id) ?? [];
      list.push(row);
      byFixture.set(row.fixture.id, list);
    }

    for (const rows of byFixture.values()) {
      const first = rows[0]!;
      checked++;
      try {
        const pf = await provider.fixture(`${first.league.provider_id}:${first.fixture.provider_id}`);
        if (!pf || pf.status !== "FT" || pf.homeGoals === undefined || pf.awayGoals === undefined) continue;

        for (const { leg } of rows) {
          const outcome = settleMarket(leg.market_key ?? "", leg.pick_key, pf.homeGoals, pf.awayGoals);
          if (!outcome) continue;
          await db.update(trackedLegs).set({ outcome, settled_at: new Date() }).where(eq(trackedLegs.id, leg.id));
          settled++;
          touchedSlips.add(leg.tracked_slip_id);
        }
      } catch {
        // one bad fixture must not stop the run
      }
    }

    for (const slipId of touchedSlips) {
      const legs = await db.select().from(trackedLegs).where(eq(trackedLegs.tracked_slip_id, slipId));
      if (legs.some((l) => l.outcome === "PENDING")) continue;
      const won = legs.every((l) => l.outcome === "WON" || l.outcome === "PUSH" || l.outcome === "VOID");
      await db
        .update(trackedSlips)
        .set({ status: won ? "WON" : "LOST", settled_at: new Date() })
        .where(eq(trackedSlips.id, slipId));
    }

    await db
      .update(jobRuns)
      .set({ status: "ok", finished_at: new Date(), stats: { checked, settled, slips: touchedSlips.size } })
      .where(eq(jobRuns.id, run!.id));

    return ok({ checked, settled, slips: touchedSlips.size });
  } catch (error) {
    await db
      .update(jobRuns)
      .set({ status: "failed", finished_at: new Date(), error: (error as Error).message })
      .where(eq(jobRuns.id, run!.id));
    return fail("INTERNAL", "Settlement run failed.", 500);
  }
}

export async function GET() {
  const rows = await getDb().select().from(jobRuns).where(inArray(jobRuns.job, ["settle"])).limit(10);
  return ok(rows.map((r) => ({ id: r.id, status: r.status, startedAt: r.started_at.toISOString(), stats: r.stats })));
}
