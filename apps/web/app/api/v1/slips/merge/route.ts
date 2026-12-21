export const dynamic = "force-dynamic";

import { slipLegs, slips } from "@oddsense/db";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

const bodySchema = z.object({
  slipIds: z.array(z.string().uuid()).min(2).max(5),
  conflictPolicy: z.enum(["higher_odds"]).default("higher_odds"),
  title: z.string().trim().max(80).optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Pick 2 to 5 slips.", 400);

  const db = getDb();
  const slipRows = await db
    .select()
    .from(slips)
    .where(and(eq(slips.user_id, session.user.id), inArray(slips.id, parsed.data.slipIds)));

  if (slipRows.length !== parsed.data.slipIds.length) return fail("NOT_FOUND", "One of the slips was not found.", 404);

  const legRows = await db.select().from(slipLegs).where(inArray(slipLegs.slip_id, parsed.data.slipIds));
  if (legRows.length === 0) return fail("CONFLICT", "Those slips have no legs.", 409);

  const chosen = new Map<string, (typeof legRows)[number]>();
  let conflicts = 0;

  for (const leg of legRows) {
    const key = [
      leg.fixture_id ?? leg.external_event_id ?? `${leg.home_raw}|${leg.away_raw}`,
      leg.market_key ?? leg.market_label_raw,
      leg.pick_key ?? leg.pick_label_raw,
    ].join("|");

    const existing = chosen.get(key);
    if (!existing) {
      chosen.set(key, leg);
      continue;
    }
    conflicts++;
    if (Number(leg.odds) > Number(existing.odds)) chosen.set(key, leg);
  }

  const legs = [...chosen.values()].sort((a, b) => a.position - b.position);
  const totalOdds = legs.reduce((acc, leg) => acc * Number(leg.odds), 1);
  const kickoffs = legs.map((l) => l.kickoff_at?.getTime() ?? Infinity).filter((n) => Number.isFinite(n));

  const [merged] = await db
    .insert(slips)
    .values({
      user_id: session.user.id,
      source: "merge",
      title: parsed.data.title ?? `Merged slip (${slipRows.length})`,
      leg_count: legs.length,
      total_odds: totalOdds.toFixed(3),
      expires_at: kickoffs.length ? new Date(Math.min(...kickoffs)) : undefined,
      fetched_at: new Date(),
    })
    .returning();

  await db.insert(slipLegs).values(
    legs.map((leg, i) => ({
      slip_id: merged!.id,
      position: i + 1,
      external_event_id: leg.external_event_id,
      sport: leg.sport,
      league_raw: leg.league_raw,
      country_raw: leg.country_raw,
      home_raw: leg.home_raw,
      away_raw: leg.away_raw,
      kickoff_at: leg.kickoff_at,
      market_key: leg.market_key,
      market_label_raw: leg.market_label_raw,
      specifier: leg.specifier,
      pick_key: leg.pick_key,
      pick_label_raw: leg.pick_label_raw,
      odds: leg.odds,
      status: leg.status,
      fixture_id: leg.fixture_id,
      match_confidence: leg.match_confidence,
      match_method: leg.match_method,
      match_swapped: leg.match_swapped,
      analysable: leg.analysable,
      unanalysable_reason: leg.unanalysable_reason,
      raw: leg.raw,
    })),
  );

  return ok({ id: merged!.id, legCount: legs.length, totalOdds, conflicts }, { status: 201 });
}
