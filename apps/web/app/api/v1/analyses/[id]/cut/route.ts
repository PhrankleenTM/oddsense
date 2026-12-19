export const dynamic = "force-dynamic";

import { analyses, cuts, legAnalyses, slipLegs, usageLedger } from "@oddsense/db";
import { optimizeCut, type OptimizerLeg } from "@oddsense/engine";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getGuestSession } from "@/lib/guest";
import { getSession } from "@/lib/session";

const bodySchema = z.object({
  targetMin: z.number().positive(),
  targetMax: z.number().positive().optional(),
  mode: z.enum(["SAFEST", "BALANCED", "VALUE"]).default("SAFEST"),
  minLegs: z.number().int().positive().optional(),
  maxLegs: z.number().int().positive().optional(),
  lockLegIds: z.array(z.string().uuid()).default([]),
  excludeLegIds: z.array(z.string().uuid()).default([]),
});

function lagosDay(): string {
  return new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
}

async function loadOwned(id: string) {
  const db = getDb();
  const session = await getSession();
  const guest = session ? null : await getGuestSession();
  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, id)).limit(1);
  if (!analysis) return null;
  const owned = session ? analysis.user_id === session.user.id : analysis.guest_session_id === guest?.id;
  if (!owned) return null;

  const rows = await db
    .select({ la: legAnalyses, leg: slipLegs })
    .from(legAnalyses)
    .innerJoin(slipLegs, eq(slipLegs.id, legAnalyses.slip_leg_id))
    .where(eq(legAnalyses.analysis_id, id));

  return { db, analysis, rows };
}

type JoinedRow = {
  la: typeof legAnalyses.$inferSelect;
  leg: typeof slipLegs.$inferSelect;
};

function toOptimizerLegs(rows: JoinedRow[]): OptimizerLeg[] {
  return rows
    .filter(({ la }) => la.p_final !== null && la.verdict !== "NA")
    .map(({ la, leg }) => ({
      id: leg.id,
      p: Number(la.p_final),
      odds: Number(leg.odds),
      verdict: la.verdict,
      grade: la.grade ?? undefined,
      kickoff: leg.kickoff_at?.toISOString() ?? undefined,
    }));
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owned = await loadOwned(id);
  if (!owned) return fail("NOT_FOUND", "Analysis not found.", 404);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the cut options.", 400, parsed.error.flatten());

  const legs = toOptimizerLegs(owned.rows);
  if (legs.length === 0) return fail("CONFLICT", "This analysis has no analysable legs to cut.", 409);

  const result = optimizeCut(legs, {
    targetMin: parsed.data.targetMin,
    targetMax: parsed.data.targetMax,
    mode: parsed.data.mode,
    minLegs: parsed.data.minLegs,
    maxLegs: parsed.data.maxLegs,
    lockLegIds: parsed.data.lockLegIds,
    excludeLegIds: parsed.data.excludeLegIds,
  });

  const [cut] = await owned.db
    .insert(cuts)
    .values({
      analysis_id: owned.analysis.id,
      user_id: owned.analysis.user_id,
      guest_session_id: owned.analysis.guest_session_id,
      mode: parsed.data.mode,
      target_min: parsed.data.targetMin.toFixed(3),
      target_max: parsed.data.targetMax?.toFixed(3),
      min_legs: parsed.data.minLegs,
      max_legs: parsed.data.maxLegs,
      locked_leg_ids: parsed.data.lockLegIds,
      excluded_leg_ids: parsed.data.excludeLegIds,
      kept_leg_ids: result.kept.map((l) => l.legId),
      total_odds: result.totalOdds.toFixed(3),
      joint_probability: result.jointProbability.toFixed(10),
      original_joint_probability: result.original.jointProbability.toFixed(10),
      lift: result.lift.toFixed(4),
      reached_target: result.reachedTarget,
    })
    .returning();

  await owned.db.insert(usageLedger).values({
    user_id: owned.analysis.user_id,
    guest_session_id: owned.analysis.guest_session_id,
    action: "CUT",
    analysis_id: owned.analysis.id,
    day_lagos: lagosDay(),
  });

  const byId = new Map(owned.rows.map(({ leg }) => [leg.id, leg]));
  return ok({
    id: cut!.id,
    ...result,
    kept: result.kept.map((l) => ({
      ...l,
      home: byId.get(l.legId)?.home_raw,
      away: byId.get(l.legId)?.away_raw,
      pick: byId.get(l.legId)?.pick_label_raw,
    })),
    dropped: result.dropped.map((l) => ({
      ...l,
      home: byId.get(l.legId)?.home_raw,
      away: byId.get(l.legId)?.away_raw,
      pick: byId.get(l.legId)?.pick_label_raw,
    })),
  });
}

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owned = await loadOwned(id);
  if (!owned) return fail("NOT_FOUND", "Analysis not found.", 404);

  const mode = (new URL(request.url).searchParams.get("mode") ?? "SAFEST") as "SAFEST" | "BALANCED" | "VALUE";
  const legs = toOptimizerLegs(owned.rows);
  if (legs.length === 0) return ok({ mode, frontier: [] });

  const result = optimizeCut(legs, { targetMin: 1.01, mode, frontierPoints: 60 });
  return ok({ mode, frontier: result.frontier });
}
