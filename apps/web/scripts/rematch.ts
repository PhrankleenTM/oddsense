import { config } from "dotenv";
import type { ProviderFixture } from "@oddsense/football-data";

config({ path: "../../.env.local" });

async function main() {
  const { createDb, slipLegs, teamAliases, teams } = await import("@oddsense/db");
  const { and, eq, isNull, sql } = await import("drizzle-orm");
  const { EspnProvider, espnSlugForLeague, matchFixture } = await import("@oddsense/football-data");
  const { upsertFixture } = await import("../lib/fixtures");

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is missing");
  const db = createDb(databaseUrl);

  const legs = await db
    .select()
    .from(slipLegs)
    .where(and(isNull(slipLegs.fixture_id), eq(slipLegs.status, "UPCOMING"), sql`${slipLegs.kickoff_at} > now()`))
    .limit(400);

  console.log(`unmatched upcoming legs: ${legs.length}`);
  if (legs.length === 0) process.exit(0);

  const aliasRows = await db
    .select({ alias: teamAliases.normalised_alias, name: teams.name })
    .from(teamAliases)
    .innerJoin(teams, eq(teams.id, teamAliases.team_id))
    .where(eq(teamAliases.status, "approved"));
  const aliases = new Map(aliasRows.map((row) => [row.alias, row.name]));

  const dates = [...new Set(legs.map((l) => l.kickoff_at!.toISOString().slice(0, 10)))].slice(0, 7);
  const slugs = [
    ...new Set(legs.map((l) => espnSlugForLeague(l.league_raw)).filter((s): s is string => Boolean(s))),
  ].slice(0, 10);

  console.log(`dates: ${dates.join(", ")}`);
  console.log(`leagues: ${slugs.join(", ")}`);

  const provider = new EspnProvider({ leagueSlugs: slugs });
  const byDate = new Map<string, ProviderFixture[]>();
  await Promise.all(
    dates.map(async (date) => {
      try {
        byDate.set(date, await provider.fixturesByDate(date));
      } catch {
        byDate.set(date, []);
      }
    }),
  );

  let matched = 0;
  for (const leg of legs) {
    const candidates = byDate.get(leg.kickoff_at!.toISOString().slice(0, 10)) ?? [];
    if (candidates.length === 0) continue;

    const match = matchFixture(
      { home: leg.home_raw, away: leg.away_raw, league: leg.league_raw ?? undefined, kickoffUtc: leg.kickoff_at!.toISOString() },
      candidates.map((f) => ({ id: f.id, home: f.homeTeam.name, away: f.awayTeam.name, league: f.league, kickoffAt: f.kickoffAt })),
      aliases,
    );
    if (!match) continue;

    const candidate = candidates.find((f) => f.id === match.fixtureId);
    if (!candidate) continue;

    const fixtureRowId = await upsertFixture(db, candidate);
    await db
      .update(slipLegs)
      .set({
        fixture_id: fixtureRowId,
        match_confidence: match.confidence.toFixed(3),
        match_method: match.method,
        match_swapped: match.swapped,
        analysable: Boolean(leg.market_key),
        unanalysable_reason: leg.market_key ? null : "UNSUPPORTED_MARKET",
      })
      .where(eq(slipLegs.id, leg.id));
    matched++;
  }

  console.log(`matched ${matched} of ${legs.length}`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
