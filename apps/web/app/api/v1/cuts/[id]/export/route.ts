export const dynamic = "force-dynamic";

import { analyses, cuts, slipLegs, slips } from "@oddsense/db";
import { getAdapter } from "@oddsense/bookmakers";
import { BOOKMAKERS } from "@oddsense/shared";
import { eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getGuestSession } from "@/lib/guest";
import { getSession } from "@/lib/session";

const bodySchema = z.object({ bookmaker: z.enum(BOOKMAKERS).optional() });

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const session = await getSession();
  const guest = session ? null : await getGuestSession();

  const [cut] = await db.select().from(cuts).where(eq(cuts.id, id)).limit(1);
  if (!cut) return fail("NOT_FOUND", "Cut not found.", 404);
  const owned = session ? cut.user_id === session.user.id : cut.guest_session_id === guest?.id;
  if (!owned) return fail("NOT_FOUND", "Cut not found.", 404);

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the bookmaker.", 400);

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, cut.analysis_id)).limit(1);
  const [slip] = analysis ? await db.select().from(slips).where(eq(slips.id, analysis.slip_id)).limit(1) : [];
  const bookmaker = parsed.data.bookmaker ?? cut.exported_bookmaker ?? slip?.bookmaker;
  if (!bookmaker) return fail("CONFLICT", "No bookmaker for this cut.", 409);

  const adapter = getAdapter(bookmaker);
  if (!adapter.supportsExport || !adapter.exportSlip) {
    return fail("CONFLICT", `${adapter.displayName} code export is not supported yet.`, 409);
  }

  const keptIds = cut.kept_leg_ids ?? [];
  if (keptIds.length === 0) return fail("CONFLICT", "This cut has no kept legs.", 409);

  const legs = await db.select().from(slipLegs).where(inArray(slipLegs.id, keptIds));
  if (legs.length === 0) return fail("CONFLICT", "This cut has no kept legs.", 409);

  try {
    const exported = await adapter.exportSlip(
      legs.map((leg) => ({
        externalEventId: leg.external_event_id ?? "",
        sport: "football" as const,
        homeTeam: leg.home_raw,
        awayTeam: leg.away_raw,
        kickoffUtc: leg.kickoff_at?.toISOString() ?? new Date().toISOString(),
        marketKey: leg.market_key,
        marketLabelRaw: leg.market_label_raw,
        specifier: leg.specifier ?? undefined,
        pickKey: leg.pick_key,
        pickLabelRaw: leg.pick_label_raw,
        odds: Number(leg.odds),
        status: "UPCOMING" as const,
        raw: leg.raw,
      })),
    );

    const kickoffs = legs.map((l) => l.kickoff_at?.getTime() ?? Infinity).filter((n) => Number.isFinite(n));
    const expiresAt = kickoffs.length ? new Date(Math.min(...kickoffs)).toISOString() : null;

    await db
      .update(cuts)
      .set({ exported_code: exported.code, exported_bookmaker: bookmaker, exported_at: new Date() })
      .where(eq(cuts.id, id));

    return ok({ code: exported.code, url: exported.url ?? null, bookmaker, expiresAt });
  } catch (error) {
    return fail("UPSTREAM_UNAVAILABLE", (error as Error).message, 503);
  }
}
