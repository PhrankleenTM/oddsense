import { fixtures, leagues, teams } from "@oddsense/db";
import type { ProviderFixture } from "@oddsense/football-data";
import { eq } from "drizzle-orm";
import type { Db } from "@oddsense/db";

export async function upsertFixture(db: Db, pf: ProviderFixture): Promise<string> {
  const [league] = await db
    .insert(leagues)
    .values({
      provider_id: pf.leagueId || `unknown:${pf.country}`,
      name: pf.league || "Unknown league",
      country: pf.country,
      type: "league",
      enabled: true,
    })
    .onConflictDoUpdate({
      target: leagues.provider_id,
      set: { name: pf.league || "Unknown league", country: pf.country },
    })
    .returning();

  const [home] = await db
    .insert(teams)
    .values({
      provider_id: pf.homeTeam.id,
      name: pf.homeTeam.name,
      normalised_name: pf.homeTeam.name.toLowerCase(),
    })
    .onConflictDoUpdate({ target: teams.provider_id, set: { name: pf.homeTeam.name } })
    .returning();

  const [away] = await db
    .insert(teams)
    .values({
      provider_id: pf.awayTeam.id,
      name: pf.awayTeam.name,
      normalised_name: pf.awayTeam.name.toLowerCase(),
    })
    .onConflictDoUpdate({ target: teams.provider_id, set: { name: pf.awayTeam.name } })
    .returning();

  const [fixture] = await db
    .insert(fixtures)
    .values({
      provider_id: pf.providerId,
      league_id: league!.id,
      season: pf.season,
      round: pf.round,
      kickoff_at: new Date(pf.kickoffAt),
      home_team_id: home!.id,
      away_team_id: away!.id,
      status: pf.status || "NS",
      home_goals: pf.homeGoals,
      away_goals: pf.awayGoals,
    })
    .onConflictDoUpdate({
      target: fixtures.provider_id,
      set: {
        kickoff_at: new Date(pf.kickoffAt),
        status: pf.status || "NS",
        home_goals: pf.homeGoals,
        away_goals: pf.awayGoals,
        last_synced_at: new Date(),
      },
    })
    .returning();

  return fixture!.id;
}

export async function findFixture(db: Db, id: string) {
  const [row] = await db.select().from(fixtures).where(eq(fixtures.id, id)).limit(1);
  return row ?? null;
}
