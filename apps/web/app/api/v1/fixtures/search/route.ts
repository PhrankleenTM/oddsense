import { fail, ok } from "@/lib/api";
import { getFootballProvider } from "@/lib/football";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const provider = getFootballProvider();
  if (!provider) {
    return fail("UPSTREAM_UNAVAILABLE", "Football data is not connected yet. Add FOOTBALL_API_KEY.", 503);
  }

  const url = new URL(request.url);
  const q = url.searchParams.get("q")?.trim();
  const date = url.searchParams.get("date")?.trim();

  try {
    const rows = q
      ? await provider.searchFixtures(q)
      : await provider.fixturesByDate(date ?? new Date().toISOString().slice(0, 10));

    return ok(
      rows.slice(0, 20).map((f) => ({
        id: f.id,
        home: f.homeTeam.name,
        away: f.awayTeam.name,
        league: f.league,
        country: f.country,
        kickoffAt: f.kickoffAt,
      })),
    );
  } catch (error) {
    return fail("UPSTREAM_UNAVAILABLE", (error as Error).message, 503);
  }
}
