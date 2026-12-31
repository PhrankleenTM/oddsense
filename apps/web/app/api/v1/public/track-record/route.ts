export const dynamic = "force-dynamic";

import { predictionLog, trackRecordDaily } from "@oddsense/db";
import { count, desc, eq, sql } from "drizzle-orm";
import { ok } from "@/lib/api";
import { getDb } from "@/lib/db";

export async function GET() {
  const db = getDb();

  const [all] = await db.select({ n: count() }).from(predictionLog);

  const [pending] = await db
    .select({ n: count() })
    .from(predictionLog)
    .where(eq(predictionLog.outcome, "PENDING"));

  const [settled] = await db
    .select({ n: count() })
    .from(predictionLog)
    .where(sql`${predictionLog.outcome} NOT IN ('PENDING', 'VOID')`);

  const [voided] = await db
    .select({ n: count() })
    .from(predictionLog)
    .where(eq(predictionLog.outcome, "VOID"));

  const days = await db
    .select()
    .from(trackRecordDaily)
    .orderBy(desc(trackRecordDaily.day))
    .limit(90);

  return ok({
    settledLegs: settled?.n ?? 0,
    pendingLegs: pending?.n ?? 0,
    voidLegs: voided?.n ?? 0,
    totalPredictions: all?.n ?? 0,
    brier: days[0]?.brier != null ? Number(days[0].brier) : null,
    logLoss: days[0]?.log_loss != null ? Number(days[0].log_loss) : null,
    calibration: days[0]?.calibration ?? [],
    byVerdict: days[0]?.by_verdict ?? [],
    lastUpdated: days[0]?.day ?? null,
    notes: "Track record fills as predictions settle. Voided predictions are excluded from scored results, including bad outcomes.",
  });
}
