import { config } from "dotenv";

config({ path: "../../.env.local" });

async function main() {
  const { EspnProvider } = await import("@oddsense/football-data");
  const { createDb, leagues, teams, teamRatings } = await import("@oddsense/db");
  const { fitDixonColes } = await import("@oddsense/engine");
  const { eq } = await import("drizzle-orm");

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is missing");

  const slug = process.argv[2] ?? "eng.1";
  const db = createDb(databaseUrl);
  const provider = new EspnProvider({ leagueSlugs: [slug] });

  const teamList = await provider.listTeams(slug);
  console.log(`${slug}: ${teamList.length} teams`);

  const events = new Map<string, Awaited<ReturnType<typeof provider.teamResults>>[number]>();
  for (const team of teamList) {
    const results = await provider.teamResults(slug, team.id);
    for (const event of results) {
      if (event.homeGoals === undefined || event.awayGoals === undefined) continue;
      events.set(event.providerId, event);
    }
  }
  console.log(`${events.size} finished matches`);

  const matches = [...events.values()].map((event) => ({
    date: event.kickoffAt,
    homeTeamId: event.homeTeam.id,
    awayTeamId: event.awayTeam.id,
    homeGoals: event.homeGoals!,
    awayGoals: event.awayGoals!,
  }));

  if (matches.length < 20) {
    console.log("Not enough matches to fit ratings. ESPN may only return this season so far.");
  }

  const fit = fitDixonColes(matches);
  console.log(`Fitted: mu ${fit.mu.toFixed(3)}, home advantage ${fit.homeAdvantage.toFixed(3)}, rho ${fit.rho}, iterations ${fit.iterations}`);

  const [league] = await db
    .insert(leagues)
    .values({ provider_id: slug, name: slug, country: "", type: "league", enabled: true })
    .onConflictDoUpdate({ target: leagues.provider_id, set: { enabled: true } })
    .returning();

  const teamRows = [...matches.map((m) => m.homeTeamId), ...matches.map((m) => m.awayTeamId)];
  const uniqueTeamIds = [...new Set(teamRows)];
  const nameById = new Map<string, string>();
  for (const event of events.values()) {
    nameById.set(event.homeTeam.id, event.homeTeam.name);
    nameById.set(event.awayTeam.id, event.awayTeam.name);
  }

  for (const providerTeamId of uniqueTeamIds) {
    const name = nameById.get(providerTeamId) ?? providerTeamId;
    const [team] = await db
      .insert(teams)
      .values({ provider_id: providerTeamId, name, normalised_name: name.toLowerCase() })
      .onConflictDoUpdate({ target: teams.provider_id, set: { name } })
      .returning();

    const attack = fit.attack[providerTeamId] ?? 0;
    const defence = fit.defence[providerTeamId] ?? 0;
    const played = matches.filter((m) => m.homeTeamId === providerTeamId || m.awayTeamId === providerTeamId).length;

    await db
      .insert(teamRatings)
      .values({
        league_id: league!.id,
        team_id: team!.id,
        attack: attack.toFixed(5),
        defence: defence.toFixed(5),
        matches_used: played,
        league_mu: fit.mu.toFixed(5),
        league_home_adv: fit.homeAdvantage.toFixed(5),
        league_rho: fit.rho.toFixed(5),
        model_version: "dc-2026.12.0",
      })
      .onConflictDoUpdate({
        target: [teamRatings.league_id, teamRatings.team_id, teamRatings.model_version],
        set: {
          attack: attack.toFixed(5),
          defence: defence.toFixed(5),
          matches_used: played,
          league_mu: fit.mu.toFixed(5),
          league_home_adv: fit.homeAdvantage.toFixed(5),
          league_rho: fit.rho.toFixed(5),
          fitted_at: new Date(),
        },
      });
  }

  const top = uniqueTeamIds
    .map((id) => ({ id, name: nameById.get(id) ?? id, attack: fit.attack[id] ?? 0 }))
    .sort((a, b) => b.attack - a.attack)
    .slice(0, 5);
  console.log("Strongest attacks:");
  for (const t of top) console.log(`  ${t.name}: ${t.attack.toFixed(3)}`);

  const stored = await db.select().from(teamRatings).where(eq(teamRatings.league_id, league!.id));
  console.log(`${stored.length} rating rows stored`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
