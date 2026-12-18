import { slipLegs, slips, teamAliases } from "@oddsense/db";
import { baseName } from "@oddsense/football-data";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getFootballProvider } from "@/lib/football";
import { findFixture, upsertFixture } from "@/lib/fixtures";
import { getSession } from "@/lib/session";

type Params = { params: Promise<{ id: string; legId: string }> };

const bodySchema = z.object({ fixtureId: z.string().min(1) });

export async function PATCH(request: Request, { params }: Params) {
  const { id, legId } = await params;
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Send a fixtureId.", 400);

  const db = getDb();
  const [slip] = await db
    .select()
    .from(slips)
    .where(and(eq(slips.id, id), eq(slips.user_id, session.user.id)))
    .limit(1);
  if (!slip) return fail("NOT_FOUND", "Slip not found.", 404);

  const [leg] = await db
    .select()
    .from(slipLegs)
    .where(and(eq(slipLegs.id, legId), eq(slipLegs.slip_id, id)))
    .limit(1);
  if (!leg) return fail("NOT_FOUND", "Leg not found.", 404);

  const provider = getFootballProvider();
  if (!provider) return fail("UPSTREAM_UNAVAILABLE", "Football data is not connected yet. Add FOOTBALL_API_KEY.", 503);

  let pf;
  try {
    pf = await provider.fixture(parsed.data.fixtureId);
  } catch (error) {
    return fail("UPSTREAM_UNAVAILABLE", (error as Error).message, 503);
  }
  if (!pf) return fail("NOT_FOUND", "Fixture not found at the provider.", 404);

  const fixtureRowId = await upsertFixture(db, pf);
  const stored = await findFixture(db, fixtureRowId);

  const analysable = Boolean(leg.market_key);
  const [updated] = await db
    .update(slipLegs)
    .set({
      fixture_id: fixtureRowId,
      match_confidence: "1.000",
      match_method: "manual",
      match_swapped: false,
      analysable,
      unanalysable_reason: analysable ? null : "UNSUPPORTED_MARKET",
    })
    .where(eq(slipLegs.id, legId))
    .returning();

  if (stored) {
    const aliasRows = [
      { team_id: stored.home_team_id, alias: leg.home_raw, source: `bookmaker:${slip.bookmaker}` },
      { team_id: stored.away_team_id, alias: leg.away_raw, source: `bookmaker:${slip.bookmaker}` },
    ];
    await db
      .insert(teamAliases)
      .values(aliasRows.map((a) => ({ ...a, normalised_alias: baseName(a.alias), created_by: session.user.id })))
      .onConflictDoNothing();
  }

  return ok({
    legId: updated!.id,
    fixtureId: fixtureRowId,
    matchConfidence: 1,
    matchMethod: "manual",
    analysable,
    unanalysableReason: updated!.unanalysable_reason,
  });
}
