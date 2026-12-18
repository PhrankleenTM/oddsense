export interface FixtureSummary {
  id: string;
  providerId: string;
  homeTeam: string;
  awayTeam: string;
  league: string;
  kickoffAt: string;
}

export interface FootballDataProvider {
  searchFixtures(query: {
    date?: string;
    teamQuery?: string;
  }): Promise<FixtureSummary[]>;
}
