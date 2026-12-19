export const dynamic = "force-dynamic";

import { slips } from "@oddsense/db";
import { and, desc, eq, isNull, lt } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { fail, ok } from "@/lib/api";
import { getSession } from "@/lib/session";

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const url = new URL(request.url);
  const limit = Math.min(Number(url.searchParams.get("limit") ?? 20) || 20, 50);
  const cursor = url.searchParams.get("cursor");

  const where = and(
    eq(slips.user_id, session.user.id),
    isNull(slips.deleted_at),
    cursor ? lt(slips.created_at, new Date(cursor)) : undefined,
  );

  const rows = await getDb().select().from(slips).where(where).orderBy(desc(slips.created_at)).limit(limit + 1);
  const page = rows.slice(0, limit);
  const nextCursor = rows.length > limit ? page[page.length - 1]?.created_at.toISOString() : null;

  return ok(
    page.map((s) => ({
      id: s.id,
      bookmaker: s.bookmaker,
      code: s.booking_code,
      title: s.title,
      totalOdds: s.total_odds ? Number(s.total_odds) : null,
      legCount: s.leg_count,
      createdAt: s.created_at.toISOString(),
      expiresAt: s.expires_at?.toISOString() ?? null,
    })),
    { headers: { "x-next-cursor": nextCursor ?? "" } },
  );
}
