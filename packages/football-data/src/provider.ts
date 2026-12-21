export interface ProviderFixture {
  id: string;
  providerId: string;
  leagueId: string;
  league: string;
  country: string;
  season?: number;
  round?: string;
  kickoffAt: string;
  status: string;
  homeTeam: { id: string; name: string };
  awayTeam: { id: string; name: string };
  homeGoals?: number;
  awayGoals?: number;
}

export interface ProviderConfig {
  apiKey: string;
  baseUrl?: string;
  dailyBudget?: number;
}

export interface ProviderCallStats {
  calls: number;
  budget: number | null;
}

export interface FootballProvider {
  fixturesByDate(date: string): Promise<ProviderFixture[]>;
  fixture(id: string): Promise<ProviderFixture | null>;
  searchFixtures(query: string): Promise<ProviderFixture[]>;
  headToHead(homeId: string, awayId: string): Promise<ProviderFixture[]>;
  injuries(fixtureId: string): Promise<unknown[]>;
  odds(fixtureId: string): Promise<unknown[]>;
  teamResults?(leagueSlug: string, teamId: string): Promise<ProviderFixture[]>;
  matchGoals?(leagueSlug: string, eventId: string): Promise<{ minute: number; side: "home" | "away" }[]>;
}

export class ProviderError extends Error {
  constructor(
    public readonly code: "NOT_CONFIGURED" | "UNAVAILABLE" | "BUDGET_EXHAUSTED" | "QUOTA" | "CHANGED",
    message: string,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}
