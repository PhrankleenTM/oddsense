export const dynamic = "force-dynamic";

import { predictionLog, trackRecordDaily } from "@oddsense/db";
import { desc, ne } from "drizzle-orm";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { env } from "@/lib/env";

export async function POST(request: Request) {
  if (!env.CRON_SECRET) {
    return fail("UPSTREAM_UNAVAILABLE", "CRON_SECRET is not configured.", 503);
  }

  if (request.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) {
    return fail("FORBIDDEN", "Bad cron secret.", 403);
  }

  const db = getDb();
  const rows = await db
    .select()
    .from(predictionLog)
    .where(ne(predictionLog.outcome, "PENDING"));

  // p_final represents the probability of a full win.
  // HALF_WON, PUSH, HALF_LOST and LOST are therefore all zero
  // for strict full-win calibration. VOID outcomes are excluded.
  const usable = rows.filter(
    (r) =>
      r.p_final !== null &&
      r.outcome !== "VOID",
  );

  let brier = 0;
  let logLoss = 0;

  const buckets = new Map<
    number,
    { n: number; predicted: number; hits: number }
  >();

  const verdicts = new Map<string, { n: number; hits: number }>();

  for (const row of usable) {
    const p = Math.min(
      0.999999,
      Math.max(0.000001, Number(row.p_final)),
    );

    const y = row.outcome === "WON" ? 1 : 0;

    brier += Math.pow(p - y, 2);
    logLoss += -(y * Math.log(p) + (1 - y) * Math.log(1 - p));

    const bucket = Math.min(9, Math.floor(p * 10));
    const b = buckets.get(bucket) ?? {
      n: 0,
      predicted: 0,
      hits: 0,
    };

    b.n++;
    b.predicted += p;
    b.hits += y;
    buckets.set(bucket, b);

    const v = verdicts.get(row.verdict) ?? { n: 0, hits: 0 };
    v.n++;
    v.hits += y;
    verdicts.set(row.verdict, v);
  }

  const n = usable.length;

  const calibration = [...buckets.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([bucket, b]) => ({
      bucket: `${bucket * 10}-${bucket * 10 + 10}%`,
      n: b.n,
      predictedAvg: b.predicted / b.n,
      observed: b.hits / b.n,
    }));

  const byVerdict = [...verdicts.entries()].map(([verdict, v]) => ({
    verdict,
    n: v.n,
    hitRate: v.hits / v.n,
  }));

  const day = new Date(Date.now() + 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  await db
    .insert(trackRecordDaily)
    .values({
      day,
      settled: n,
      brier: n ? (brier / n).toFixed(6) : null,
      log_loss: n ? (logLoss / n).toFixed(6) : null,
      calibration,
      by_verdict: byVerdict,
    })
    .onConflictDoUpdate({
      target: trackRecordDaily.day,
      set: {
        settled: n,
        brier: n ? (brier / n).toFixed(6) : null,
        log_loss: n ? (logLoss / n).toFixed(6) : null,
        calibration,
        by_verdict: byVerdict,
      },
    });

  return ok({
    day,
    settled: n,
    brier: n ? brier / n : null,
    logLoss: n ? logLoss / n : null,
    skipped: rows.length - n,
  });
}

export async function GET() {
  const [row] = await getDb()
    .select()
    .from(trackRecordDaily)
    .orderBy(desc(trackRecordDaily.day))
    .limit(1);

  return ok(row ?? null);
}
