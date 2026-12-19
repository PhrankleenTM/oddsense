export const dynamic = "force-dynamic";

import { analyses, slips } from "@oddsense/db";
import { and, desc, eq, lt } from "drizzle-orm";
import { ok, fail } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 20) || 20, 50);
  const cursor = url.searchParams.get("cursor");

  const rows = await getDb()
    .select({ analysis: analyses, slip: slips })
    .from(analyses)
    .innerJoin(slips, eq(slips.id, analyses.slip_id))
    .where(
      and(
        eq(analyses.user_id, session.user.id),
        cursor ? lt(analyses.created_at, new Date(cursor)) : undefined,
      ),
    )
    .orderBy(desc(analyses.created_at))
    .limit(limit + 1);

  const page = rows.slice(0, limit);
  const nextCursor = rows.length > limit ? page[page.length - 1]?.analysis.created_at.toISOString() : null;

  return ok(
    page.map(({ analysis, slip }) => ({
      id: analysis.id,
      slipId: analysis.slip_id,
      bookmaker: slip.bookmaker,
      title: slip.title,
      status: analysis.status,
      totalOdds: analysis.total_odds ? Number(analysis.total_odds) : null,
      jointProbability: analysis.joint_probability ? Number(analysis.joint_probability) : null,
      createdAt: analysis.created_at.toISOString(),
      completedAt: analysis.completed_at?.toISOString() ?? null,
    })),
    { headers: { "x-next-cursor": nextCursor ?? "" } },
  );
}
