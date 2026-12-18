import { ApiFootballProvider, EspnProvider, type FootballProvider } from "@oddsense/football-data";
import { env } from "./env";

let cached: FootballProvider | null = null;

export function getFootballProvider(): FootballProvider {
  if (cached) return cached;
  cached = env.FOOTBALL_API_KEY
    ? new ApiFootballProvider({
        apiKey: env.FOOTBALL_API_KEY,
        baseUrl: env.FOOTBALL_API_BASE_URL,
        dailyBudget: env.FOOTBALL_DAILY_BUDGET,
      })
    : new EspnProvider();
  return cached;
}
