export const dynamic = "force-dynamic";

import { analyses, bookmakerHealth, payments, slips, users } from "@oddsense/db";
import { count, eq, gte, sql } from "drizzle-orm";
import { ok, fail } from "@/lib/api";
import { requireAdmin } from "@/lib/admin";
import { getDb } from "@/lib/db";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return fail("FORBIDDEN", "Admins only.", 403);

  const db = getDb();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [userCount] = await db.select({ n: count() }).from(users);
  const [slipCount] = await db.select({ n: count() }).from(slips);
  const [analysesToday] = await db.select({ n: count() }).from(analyses).where(gte(analyses.created_at, since));
  const [revenue] = await db
    .select({ kobo: sql<number>`coalesce(sum(${payments.amount_kobo}), 0)::int` })
    .from(payments)
    .where(eq(payments.status, "success"));
  const bookmakers = await db.select().from(bookmakerHealth);

  return ok({
    users: userCount?.n ?? 0,
    slips: slipCount?.n ?? 0,
    analyses24h: analysesToday?.n ?? 0,
    revenueKobo: revenue?.kobo ?? 0,
    bookmakers: bookmakers.map((b) => ({
      id: b.bookmaker,
      enabled: b.enabled,
      circuitState: b.circuit_state,
      success24h: b.success_24h,
      failure24h: b.failure_24h,
      lastError: b.last_error,
    })),
    providerQuotaUsedPct: null,
    llmSpendKobo: 0,
  });
}
