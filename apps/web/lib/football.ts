import { ApiFootballProvider } from "@oddsense/football-data";
import { env } from "./env";

let cached: ApiFootballProvider | null = null;

export function getFootballProvider(): ApiFootballProvider | null {
  if (!env.FOOTBALL_API_KEY) return null;
  if (!cached) {
    cached = new ApiFootballProvider({
      apiKey: env.FOOTBALL_API_KEY,
      baseUrl: env.FOOTBALL_API_BASE_URL,
      dailyBudget: env.FOOTBALL_DAILY_BUDGET,
    });
  }
  return cached;
}
