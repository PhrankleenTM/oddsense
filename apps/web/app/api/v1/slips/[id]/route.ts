export const dynamic = "force-dynamic";

import { slipLegs, slips } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

async function ownedSlip(id: string) {
  const session = await getSession();
  if (!session) return { error: fail("UNAUTHENTICATED", "Sign in first.", 401) };
  const [slip] = await getDb().select().from(slips).where(eq(slips.id, id)).limit(1);
  if (!slip || slip.deleted_at) return { error: fail("NOT_FOUND", "Slip not found.", 404) };
  if (slip.user_id !== session.user.id) return { error: fail("NOT_FOUND", "Slip not found.", 404) };
  return { slip };
}

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const result = await ownedSlip(id);
  if ("error" in result) return result.error;

  const legs = await getDb().select().from(slipLegs).where(eq(slipLegs.slip_id, id));

  return ok({
    id: result.slip.id,
    bookmaker: result.slip.bookmaker,
    code: result.slip.booking_code,
    title: result.slip.title,
    totalOdds: result.slip.total_odds ? Number(result.slip.total_odds) : null,
    expiresAt: result.slip.expires_at?.toISOString() ?? null,
    legs: legs.map((l) => ({
      id: l.id,
      position: l.position,
      homeRaw: l.home_raw,
      awayRaw: l.away_raw,
      leagueRaw: l.league_raw,
      kickoffAt: l.kickoff_at?.toISOString() ?? null,
      marketKey: l.market_key,
      pickLabel: l.pick_label_raw,
      odds: Number(l.odds),
      status: l.status,
      analysable: l.analysable,
      unanalysableReason: l.unanalysable_reason,
    })),
  });
}

const patchSchema = z.object({ title: z.string().trim().max(80) });

export async function PATCH(request: Request, { params }: Params) {
  const { id } = await params;
  const result = await ownedSlip(id);
  if ("error" in result) return result.error;

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the title.", 400);

  const [updated] = await getDb().update(slips).set({ title: parsed.data.title }).where(eq(slips.id, id)).returning();
  return ok({ id: updated!.id, title: updated!.title });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const result = await ownedSlip(id);
  if ("error" in result) return result.error;

  await getDb().update(slips).set({ deleted_at: new Date() }).where(eq(slips.id, id));
  return new Response(null, { status: 204 });
}
