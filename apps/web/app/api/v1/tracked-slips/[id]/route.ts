export const dynamic = "force-dynamic";

import { trackedLegs, trackedSlips } from "@oddsense/db";
import { and, eq } from "drizzle-orm";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

type Params = { params: Promise<{ id: string }> };

async function owned(id: string) {
  const session = await getSession();
  if (!session) return { error: fail("UNAUTHENTICATED", "Sign in first.", 401) };
  const [slip] = await getDb()
    .select()
    .from(trackedSlips)
    .where(and(eq(trackedSlips.id, id), eq(trackedSlips.user_id, session.user.id)))
    .limit(1);
  if (!slip) return { error: fail("NOT_FOUND", "Tracked slip not found.", 404) };
  return { slip };
}

export async function GET(_request: Request, { params }: Params) {
  const { id } = await params;
  const result = await owned(id);
  if ("error" in result) return result.error;

  const legs = await getDb().select().from(trackedLegs).where(eq(trackedLegs.tracked_slip_id, id));

  return ok({
    id: result.slip.id,
    label: result.slip.label,
    status: result.slip.status,
    totalOdds: Number(result.slip.total_odds),
    jointProbabilityAtSave: Number(result.slip.joint_probability_at_save),
    stakeNaira: result.slip.stake_kobo ? result.slip.stake_kobo / 100 : null,
    createdAt: result.slip.created_at.toISOString(),
    settledAt: result.slip.settled_at?.toISOString() ?? null,
    legs: legs.map((l) => ({
      id: l.id,
      home: l.home_name,
      away: l.away_name,
      pick: l.pick_label,
      odds: Number(l.odds),
      pFinal: l.p_final ? Number(l.p_final) : null,
      outcome: l.outcome,
      kickoffAt: l.kickoff_at?.toISOString() ?? null,
    })),
  });
}

export async function DELETE(_request: Request, { params }: Params) {
  const { id } = await params;
  const result = await owned(id);
  if ("error" in result) return result.error;
  await getDb().delete(trackedSlips).where(eq(trackedSlips.id, id));
  return new Response(null, { status: 204 });
}
