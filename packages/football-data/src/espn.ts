import { ProviderError, type FootballProvider, type ProviderFixture } from "./provider";

type Dict = Record<string, unknown>;

function asDict(v: unknown): Dict | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : null;
}

function arr(v: unknown): Dict[] {
  return Array.isArray(v) ? v.map(asDict).filter((x): x is Dict => Boolean(x)) : [];
}

function str(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

function num(v: unknown): number | undefined {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

function scoreOf(v: unknown): number | undefined {
  if (typeof v === "number") return v;
  if (typeof v === "string" && v.trim() !== "") return Number(v);
  const d = asDict(v);
  if (d?.value !== undefined) return Number(d.value);
  if (d?.displayValue !== undefined) return Number(d.displayValue);
  return undefined;
}

export interface EspnOptions {
  leagueSlugs?: string[];
  baseUrl?: string;
}

export const ESPN_DEFAULT_LEAGUES = [
  "eng.1",
  "eng.2",
  "esp.1",
  "ita.1",
  "ger.1",
  "fra.1",
  "uefa.champions",
  "uefa.europa",
  "usa.1",
];

export function espnSlugForLeague(raw: string | null | undefined, country?: string | null): string | null {
  if (!raw) return null;
  const s = raw.toLowerCase();
  const c = (country ?? "").toLowerCase();
  const has = (...words: string[]) => words.every((w) => s.includes(w));

  const genericPremier = has("premier league") && !has("champions") && !has("scottish") && !has("scotland");
  if (genericPremier && c && !c.includes("england") && !c.includes("english")) return null;

  if (has("champions league")) return "uefa.champions";
  if (has("europa league") && !has("conference")) return "uefa.europa";
  if (has("conference league")) return "uefa.europa.conf";
  if (has("scotland") || has("scottish") || has("premiership")) return "sco.1";
  if (has("national league")) return "eng.5";
  if (has("england") || has("english") || has("premier league") || has("championship")) {
    if (has("championship")) return "eng.2";
    return "eng.1";
  }
  if (has("spain") || has("laliga") || has("la liga")) return "esp.1";
  if (has("italy") || has("serie a")) return "ita.1";
  if (has("germany") || has("bundesliga")) return "ger.1";
  if (has("france") || has("ligue 1")) return "fra.1";
  if (has("scotland") || has("scottish")) return "sco.1";
  if (has("netherlands") || has("eredivisie")) return "ned.1";
  if (has("portugal") || has("primeira")) return "por.1";
  if (has("turkey") || has("super lig")) return "tur.1";
  if (has("usa") || has("mls")) return "usa.1";
  if (has("brazil")) return "bra.1";
  if (has("argentina")) return "arg.1";
  if (has("saudi")) return "ksa.1";
  return null;
}

export class EspnProvider implements FootballProvider {
  private readonly baseUrl: string;
  private readonly leagueSlugs: string[];

  constructor(options: EspnOptions = {}) {
    this.baseUrl = options.baseUrl ?? "https://site.api.espn.com";
    this.leagueSlugs = options.leagueSlugs ?? ESPN_DEFAULT_LEAGUES;
  }

  private async get(path: string): Promise<Dict> {
    const res = await fetch(this.baseUrl + path, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
        Accept: "application/json",
      },
    });
    if (res.status === 429) throw new ProviderError("QUOTA", "ESPN rate limited the request.");
    if (!res.ok) throw new ProviderError("UNAVAILABLE", `ESPN returned ${res.status}.`);
    const json = asDict(await res.json());
    if (!json) throw new ProviderError("CHANGED", "ESPN returned a non-object response.");
    return json;
  }

  private toFixture(event: Dict, leagueSlug: string, leagueName?: string): ProviderFixture | null {
    const competition = arr(event.competitions)[0] ?? asDict(event.competition);
    const competitors = arr(competition?.competitors);
    const home = competitors.find((c) => c.homeAway === "home");
    const away = competitors.find((c) => c.homeAway === "away");
    const homeTeam = asDict(home?.team);
    const awayTeam = asDict(away?.team);
    const eventId = str(event.id) ?? str(competition?.id);
    if (!homeTeam || !awayTeam || !eventId) return null;

    const statusType = asDict(asDict(competition?.status)?.type);
    const state = str(statusType?.state) ?? "pre";
    const status = state === "post" ? "FT" : state === "in" ? "LIVE" : "NS";
    const league = asDict(event.league);

    return {
      id: `${leagueSlug}:${eventId}`,
      providerId: eventId,
      leagueId: leagueSlug,
      league: leagueName ?? str(league?.name) ?? leagueSlug,
      country: "",
      season: undefined,
      round: undefined,
      kickoffAt: str(event.date) ?? str(competition?.date) ?? new Date().toISOString(),
      status,
      homeTeam: { id: String(homeTeam.id ?? ""), name: str(homeTeam.displayName) ?? str(homeTeam.name) ?? "" },
      awayTeam: { id: String(awayTeam.id ?? ""), name: str(awayTeam.displayName) ?? str(awayTeam.name) ?? "" },
      homeGoals: scoreOf(home?.score),
      awayGoals: scoreOf(away?.score),
    };
  }

  async listTeams(leagueSlug: string): Promise<{ id: string; name: string }[]> {
    const json = await this.get(`/apis/site/v2/sports/soccer/${leagueSlug}/teams`);
    const teams: { id: string; name: string }[] = [];
    for (const sport of arr(json.sports)) {
      for (const league of arr(sport.leagues)) {
        for (const entry of arr(league.teams)) {
          const team = asDict(entry.team);
          const id = str(team?.id);
          const name = str(team?.displayName) ?? str(team?.name);
          if (id && name) teams.push({ id, name });
        }
      }
    }
    return teams;
  }

  async teamResults(leagueSlug: string, teamId: string): Promise<ProviderFixture[]> {
    const json = await this.get(`/apis/site/v2/sports/soccer/${leagueSlug}/teams/${teamId}/schedule`);
    const leagueName = str(asDict(json.league)?.name);
    return arr(json.events)
      .map((event) => this.toFixture(event, leagueSlug, leagueName))
      .filter((f): f is ProviderFixture => Boolean(f));
  }

  async fixturesByDate(date: string): Promise<ProviderFixture[]> {    const compact = date.replace(/-/g, "");
    const out: ProviderFixture[] = [];
    for (const slug of this.leagueSlugs) {
      try {
        const json = await this.get(`/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${compact}`);
        const leagueName = str(asDict(arr(json.leagues)[0])?.name);
        for (const event of arr(json.events)) {
          const fixture = this.toFixture(event, slug, leagueName);
          if (fixture) out.push(fixture);
        }
      } catch (error) {
        if (error instanceof ProviderError && error.code === "QUOTA") throw error;
      }
    }
    return out;
  }

  async fixture(id: string): Promise<ProviderFixture | null> {
    const parts = id.includes(":") ? id.split(":") : ["eng.1", id];
    const slug = parts[0] ?? "eng.1";
    const eventId = parts[1] ?? id;
    const json = await this.get(`/apis/site/v2/sports/soccer/${slug}/summary?event=${eventId}`);
    const header = asDict(json.header);
    const competition = arr(header?.competitions)[0];
    if (!competition) return null;
    const league = asDict(header?.league);
    const event: Dict = {
      id: eventId,
      date: competition.date,
      competitions: [competition],
      league,
    };
    return this.toFixture(event, slug, str(league?.name));
  }

  async searchFixtures(query: string): Promise<ProviderFixture[]> {
    const search = await this.get(`/apis/common/v3/search?query=${encodeURIComponent(query)}&limit=10&type=team&sport=soccer`);
    const team = arr(search.items).find((item) => item.type === "team");
    if (!team) return [];
    const teamId = str(team.id);
    const slug = str(team.defaultLeagueSlug) ?? "eng.1";
    if (!teamId) return [];

    const out: ProviderFixture[] = [];
    const seen = new Set<string>();
    for (let offset = 0; offset < 10; offset++) {
      const day = new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10).replace(/-/g, "");
      const json = await this.get(`/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${day}`);
      const leagueName = str(asDict(arr(json.leagues)[0])?.name);
      for (const event of arr(json.events)) {
        const fixture = this.toFixture(event, slug, leagueName);
        if (!fixture) continue;
        if (fixture.homeTeam.id !== teamId && fixture.awayTeam.id !== teamId) continue;
        if (seen.has(fixture.id)) continue;
        seen.add(fixture.id);
        out.push(fixture);
      }
    }
    return out.sort((a, b) => new Date(a.kickoffAt).getTime() - new Date(b.kickoffAt).getTime());
  }

  async headToHead(): Promise<ProviderFixture[]> {    throw new ProviderError("UNAVAILABLE", "ESPN does not expose head to head yet.");
  }

  async matchGoals(leagueSlug: string, eventId: string): Promise<{ minute: number; side: "home" | "away" }[]> {
    const json = await this.get(`/apis/site/v2/sports/soccer/${leagueSlug}/summary?event=${eventId}`);
    const competition = arr(asDict(json.header)?.competitions)[0];
    const sides = new Map<string, "home" | "away">();
    for (const competitor of arr(competition?.competitors)) {
      const id = str(asDict(competitor.team)?.id);
      const side = competitor.homeAway === "home" ? "home" : competitor.homeAway === "away" ? "away" : undefined;
      if (id && side) sides.set(id, side);
    }

    return arr(json.keyEvents)
      .filter((event) => event.scoringPlay === true && event.shootout !== true)
      .map((event) => {
        const teamId = str(asDict(event.team)?.id) ?? "";
        const side = sides.get(teamId);
        const minute = (num(asDict(event.clock)?.value) ?? 0) / 60;
        return side ? { minute, side } : null;
      })
      .filter((event): event is { minute: number; side: "home" | "away" } => Boolean(event))
      .sort((a, b) => a.minute - b.minute);
  }

  async injuries(): Promise<unknown[]> {
    throw new ProviderError("UNAVAILABLE", "ESPN does not expose injuries yet.");
  }

  async odds(): Promise<unknown[]> {
    throw new ProviderError("UNAVAILABLE", "ESPN does not expose pre-match odds yet.");
  }
}
