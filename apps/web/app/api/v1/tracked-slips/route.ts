export const dynamic = "force-dynamic";

import {
  analyses,
  legAnalyses,
  slipLegs,
  trackedLegs,
  trackedSlips,
} from "@oddsense/db";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

const bodySchema = z.object({
  analysisId: z.string().uuid(),
  label: z.string().trim().max(80).optional(),
  stakeNaira: z.number().nonnegative().optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return fail("UNAUTHENTICATED", "Sign in first.", 401);
  }

  const parsed = bodySchema.safeParse(
    await request.json().catch(() => null),
  );

  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Send an analysisId.", 400);
  }

  const db = getDb();

  const [analysis] = await db
    .select()
    .from(analyses)
    .where(
      and(
        eq(analyses.id, parsed.data.analysisId),
        eq(analyses.user_id, session.user.id),
      ),
    )
    .limit(1);

  if (!analysis) {
    return fail("NOT_FOUND", "Analysis not found.", 404);
  }

  const rows = await db
    .select({ la: legAnalyses, leg: slipLegs })
    .from(legAnalyses)
    .innerJoin(slipLegs, eq(slipLegs.id, legAnalyses.slip_leg_id))
    .where(eq(legAnalyses.analysis_id, analysis.id));

  if (rows.length === 0) {
    return fail("CONFLICT", "This analysis has no legs to track.", 409);
  }

  const trackedLegRows = rows
    .filter(({ la }) => la.p_final !== null)
    .map(({ la, leg }) => ({
      slip_leg_id: leg.id,
      fixture_id: leg.fixture_id,
      home_name: leg.home_raw,
      away_name: leg.away_raw,
      kickoff_at: leg.kickoff_at,
      market_key: leg.market_key,
      pick_key: leg.pick_key,
      pick_label: leg.pick_label_raw,
      odds: leg.odds,

      // p_final is the probability of a full win.
      p_final: la.p_final,

      // Preserve the complete settlement distribution.
      p_half_win: la.p_half_win,
      p_push: la.p_push,
      p_half_loss: la.p_half_loss,
      p_loss: la.p_loss,
    }));

  if (trackedLegRows.length === 0) {
    return fail("CONFLICT", "No analysed legs to track.", 409);
  }

  const totalOdds = trackedLegRows.reduce(
    (acc, l) => acc * Number(l.odds),
    1,
  );

  const joint = trackedLegRows.reduce(
    (acc, l) => acc * Number(l.p_final),
    1,
  );

  const [tracked] = await db
    .insert(trackedSlips)
    .values({
      user_id: session.user.id,
      slip_id: analysis.slip_id,
      label: parsed.data.label,
      total_odds: totalOdds.toFixed(3),
      joint_probability_at_save: joint.toFixed(10),
      stake_kobo: parsed.data.stakeNaira
        ? Math.round(parsed.data.stakeNaira * 100)
        : undefined,
    })
    .returning();

  await db
    .insert(trackedLegs)
    .values(
      trackedLegRows.map((l) => ({
        ...l,
        tracked_slip_id: tracked!.id,
      })),
    );

  return ok(
    {
      id: tracked!.id,
      legs: trackedLegRows.length,
      totalOdds,
      jointProbability: joint,
    },
    { status: 201 },
  );
}

export async function GET() {
  const session = await getSession();

  if (!session) {
    return fail("UNAUTHENTICATED", "Sign in first.", 401);
  }

  const rows = await getDb()
    .select()
    .from(trackedSlips)
    .where(eq(trackedSlips.user_id, session.user.id))
    .orderBy(desc(trackedSlips.created_at));

  return ok(
    rows.map((r) => ({
      id: r.id,
      label: r.label,
      status: r.status,
      totalOdds: Number(r.total_odds),
      jointProbabilityAtSave: Number(r.joint_probability_at_save),
      createdAt: r.created_at.toISOString(),
      settledAt: r.settled_at?.toISOString() ?? null,
    })),
  );
}
