import { ProviderError, type ProviderConfig, type ProviderFixture } from "./provider";

type Dict = Record<string, unknown>;

function asDict(v: unknown): Dict | null {
  return v && typeof v === "object" && !Array.isArray(v) ? (v as Dict) : null;
}

function arr(v: unknown): Dict[] {
  return Array.isArray(v) ? v.map(asDict).filter((x): x is Dict => Boolean(x)) : [];
}

function toFixture(item: Dict): ProviderFixture | null {
  const fixture = asDict(item.fixture);
  const league = asDict(item.league);
  const teams = asDict(item.teams);
  const goals = asDict(item.goals);
  const home = asDict(teams?.home);
  const away = asDict(teams?.away);
  if (!fixture || !home || !away) return null;

  const id = String(fixture.id ?? "");
  return {
    id,
    providerId: id,
    leagueId: String(league?.id ?? ""),
    league: String(league?.name ?? ""),
    country: String(league?.country ?? ""),
    season: typeof league?.season === "number" ? league.season : undefined,
    round: typeof league?.round === "string" ? league.round : undefined,
    kickoffAt: String(fixture.date ?? ""),
    status: String(asDict(fixture.status)?.short ?? ""),
    homeTeam: { id: String(home.id ?? ""), name: String(home.name ?? "") },
    awayTeam: { id: String(away.id ?? ""), name: String(away.name ?? "") },
    homeGoals: typeof goals?.home === "number" ? goals.home : undefined,
    awayGoals: typeof goals?.away === "number" ? goals.away : undefined,
  };
}

export class ApiFootballProvider {
  private calls = 0;
  private readonly baseUrl: string;

  constructor(private readonly config: ProviderConfig) {
    this.baseUrl = config.baseUrl ?? "https://v3.football.api-sports.io";
  }

  get stats(): { calls: number; budget: number | null } {
    return { calls: this.calls, budget: this.config.dailyBudget ?? null };
  }

  private async get(path: string, params: Record<string, string | number | undefined>): Promise<Dict> {
    if (this.config.dailyBudget !== undefined && this.calls >= this.config.dailyBudget) {
      throw new ProviderError("BUDGET_EXHAUSTED", "Daily provider budget reached.");
    }
    const url = new URL(this.baseUrl + path);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined) url.searchParams.set(k, String(v));
    }

    this.calls++;
    const res = await fetch(url, { headers: { "x-apisports-key": this.config.apiKey } });
    if (res.status === 429) throw new ProviderError("QUOTA", "Provider quota exceeded.");
    if (!res.ok) throw new ProviderError("UNAVAILABLE", `Provider returned ${res.status}.`);

    const json = asDict(await res.json());
    if (!json) throw new ProviderError("CHANGED", "Provider returned a non-object response.");
    const errors = json.errors;
    if (errors && !Array.isArray(errors) && Object.keys(errors as Dict).length > 0) {
      throw new ProviderError("UNAVAILABLE", Object.values(errors as Dict).join("; "));
    }
    return json;
  }

  async fixturesByDate(date: string): Promise<ProviderFixture[]> {
    const json = await this.get("/fixtures", { date });
    return arr(json.response).map(toFixture).filter((f): f is ProviderFixture => Boolean(f));
  }

  async fixture(id: string): Promise<ProviderFixture | null> {
    const json = await this.get("/fixtures", { id });
    return arr(json.response).map(toFixture)[0] ?? null;
  }

  async searchFixtures(query: string): Promise<ProviderFixture[]> {
    const team = await this.get("/teams", { search: query });
    const first = arr(team.response)[0];
    const teamId = asDict(first?.team)?.id;
    if (!teamId) return [];
    const json = await this.get("/fixtures", { team: Number(teamId), next: 20 });
    return arr(json.response).map(toFixture).filter((f): f is ProviderFixture => Boolean(f));
  }

  async headToHead(homeId: string, awayId: string): Promise<ProviderFixture[]> {
    const json = await this.get("/fixtures/headtohead", { h2h: `${homeId}-${awayId}`, last: 10 });
    return arr(json.response).map(toFixture).filter((f): f is ProviderFixture => Boolean(f));
  }

  async injuries(fixtureId: string): Promise<Dict[]> {
    const json = await this.get("/injuries", { fixture: fixtureId });
    return arr(json.response);
  }

  async odds(fixtureId: string): Promise<Dict[]> {
    const json = await this.get("/odds", { fixture: fixtureId });
    return arr(json.response);
  }
}
