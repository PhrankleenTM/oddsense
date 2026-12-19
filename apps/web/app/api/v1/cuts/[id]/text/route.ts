export const dynamic = "force-dynamic";

import { analyses, cuts, slipLegs, slips } from "@oddsense/db";
import { eq, inArray } from "drizzle-orm";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getGuestSession } from "@/lib/guest";
import { getSession } from "@/lib/session";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const session = await getSession();
  const guest = session ? null : await getGuestSession();

  const [cut] = await db.select().from(cuts).where(eq(cuts.id, id)).limit(1);
  if (!cut) return fail("NOT_FOUND", "Cut not found.", 404);
  const owned = session ? cut.user_id === session.user.id : cut.guest_session_id === guest?.id;
  if (!owned) return fail("NOT_FOUND", "Cut not found.", 404);

  const [analysis] = await db.select().from(analyses).where(eq(analyses.id, cut.analysis_id)).limit(1);
  const [slip] = analysis ? await db.select().from(slips).where(eq(slips.id, analysis.slip_id)).limit(1) : [];

  const keptIds = cut.kept_leg_ids ?? [];
  const legs = keptIds.length ? await db.select().from(slipLegs).where(inArray(slipLegs.id, keptIds)) : [];

  const lines = legs
    .sort((a, b) => a.position - b.position)
    .map((leg) => `${leg.home_raw} vs ${leg.away_raw} | ${leg.pick_label_raw} | ${Number(leg.odds).toFixed(2)}`);

  const text = [
    `Oddsense slip${slip?.bookmaker ? ` for ${slip.bookmaker}` : ""}`,
    ...lines,
    "",
    `Total odds: ${Number(cut.total_odds).toFixed(2)}`,
    `Chance all legs land: ${(Number(cut.joint_probability) * 100).toFixed(2)}%`,
    "Estimates, not guarantees. 18+.",
  ].join("\n");

  return ok({ text, bookmaker: slip?.bookmaker ?? null, legs: lines.length });
}
