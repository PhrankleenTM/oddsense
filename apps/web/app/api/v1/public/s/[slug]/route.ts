export const dynamic = "force-dynamic";

import { analyses, legAnalyses, shares, slipLegs, slips } from "@oddsense/db";
import { eq, sql } from "drizzle-orm";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const db = getDb();

  const [share] = await db.select().from(shares).where(eq(shares.slug, slug)).limit(1);
  if (!share || share.revoked_at || !share.analysis_id) {
    return fail("NOT_FOUND", "Share not found.", 404);
  }

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, share.analysis_id)).limit(1);
  if (!analysis) return fail("NOT_FOUND", "Share not found.", 404);

  const [slip] = await db.select().from(slips).where(eq(slips.id, analysis.slip_id)).limit(1);
  const rows = await db
    .select({ la: legAnalyses, leg: slipLegs })
    .from(legAnalyses)
    .innerJoin(slipLegs, eq(slipLegs.id, legAnalyses.slip_leg_id))
    .where(eq(legAnalyses.analysis_id, analysis.id));

  await db.update(shares).set({ view_count: sql`${shares.view_count} + 1` }).where(eq(shares.id, share.id));

  return ok({
    slug,
    bookmaker: slip?.bookmaker ?? null,
    title: slip?.title ?? null,
    totalOdds: analysis.total_odds ? Number(analysis.total_odds) : null,
    jointProbability: analysis.joint_probability ? Number(analysis.joint_probability) : null,
    expectedLegsLost: analysis.expected_legs_lost ? Number(analysis.expected_legs_lost) : null,
    legs: rows.map(({ la, leg }) => ({
      home: leg.home_raw,
      away: leg.away_raw,
      league: leg.league_raw,
      pick: leg.pick_label_raw,
      odds: Number(leg.odds),
      pFinal: la.p_final ? Number(la.p_final) : null,
      verdict: la.verdict,
      grade: la.grade,
    })),
    disclaimer: "Probabilities are statistical estimates, not guarantees. Oddsense does not accept bets.",
  });
}
