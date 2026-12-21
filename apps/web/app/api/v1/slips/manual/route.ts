export const dynamic = "force-dynamic";

import { slipLegs, slips, users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getFootballProvider } from "@/lib/football";
import { upsertFixture } from "@/lib/fixtures";
import { getSession } from "@/lib/session";

const legSchema = z.object({
  fixtureId: z.string().min(1),
  marketKey: z.string().min(1),
  pickKey: z.string().min(1),
  marketLabel: z.string().min(1),
  pickLabel: z.string().min(1),
  odds: z.number().gt(1).max(1000),
});

const bodySchema = z.object({
  title: z.string().trim().max(80).optional(),
  legs: z.array(legSchema).min(1).max(30),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const db = getDb();
  const [profile] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!profile?.age_confirmed_at) return fail("AGE_NOT_CONFIRMED", "Confirm you are 18 or older first.", 403);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the legs.", 400, parsed.error.flatten());

  const provider = getFootballProvider();
  const rows = [];

  for (const leg of parsed.data.legs) {
    let fixture;
    try {
      fixture = await provider.fixture(leg.fixtureId);
    } catch {
      return fail("UPSTREAM_UNAVAILABLE", "Football data is not responding.", 503);
    }
    if (!fixture) return fail("NOT_FOUND", `Fixture ${leg.fixtureId} not found.`, 404);

    const fixtureRowId = await upsertFixture(db, fixture);
    rows.push({
      fixture_id: fixtureRowId,
      external_event_id: fixture.providerId,
      league_raw: fixture.league,
      home_raw: fixture.homeTeam.name,
      away_raw: fixture.awayTeam.name,
      kickoff_at: new Date(fixture.kickoffAt),
      market_key: leg.marketKey,
      market_label_raw: leg.marketLabel,
      pick_key: leg.pickKey,
      pick_label_raw: leg.pickLabel,
      odds: leg.odds.toFixed(3),
      status: "UPCOMING" as const,
      match_confidence: "1.000",
      match_method: "manual" as const,
      analysable: true,
    });
  }

  const totalOdds = rows.reduce((acc, leg) => acc * Number(leg.odds), 1);
  const expiresAt = new Date(Math.min(...rows.map((l) => l.kickoff_at.getTime())));

  const [slip] = await db
    .insert(slips)
    .values({
      user_id: session.user.id,
      source: "manual",
      title: parsed.data.title,
      leg_count: rows.length,
      total_odds: totalOdds.toFixed(3),
      expires_at: expiresAt,
      fetched_at: new Date(),
    })
    .returning();

  await db.insert(slipLegs).values(rows.map((leg, i) => ({ ...leg, slip_id: slip!.id, position: i + 1 })));

  return ok({ id: slip!.id, legCount: rows.length, totalOdds }, { status: 201 });
}
