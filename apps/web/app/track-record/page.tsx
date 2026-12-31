export const dynamic = "force-dynamic";

import { predictionLog, trackRecordDaily } from "@oddsense/db";
import { count, desc, eq, sql } from "drizzle-orm";
import { ShieldCheck } from "lucide-react";
import { LogoMark } from "@/components/logo-mark";
import { getDb } from "@/lib/db";

export const metadata = {
  title: "Track record - Oddsense",
  description: "Every prediction logged before kickoff and scored after. Including the bad ones.",
};

export default async function TrackRecordPage() {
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

  const latest = days[0];

  return (
    <main className="mx-auto w-full max-w-[720px] px-4 py-6 sm:px-6">
      <header className="flex items-center justify-between">
        <a href="/" className="flex items-center gap-2" aria-label="Oddsense home">
          <LogoMark size={28} />
          <span className="font-display text-lg font-bold lowercase tracking-tight">oddsense</span>
        </a>
        <a href="/track-record" className="text-sm font-semibold text-muted">Methodology</a>
      </header>

      <h1 className="mt-6 font-display text-3xl font-bold tracking-tight">Track record</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Every prediction is logged before kickoff and scored afterwards. The page shows calibration
        honestly, including when the model is wrong. Voided predictions are excluded from scored results.
      </p>

      <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { label: "Predictions", value: all?.n ?? 0 },
          { label: "Pending", value: pending?.n ?? 0 },
          { label: "Settled", value: settled?.n ?? 0 },
          { label: "Voided", value: voided?.n ?? 0 },
        ].map((box) => (
          <div key={box.label} className="rounded-lg border border-line bg-surface p-4">
            <p className="text-xs uppercase tracking-[0.04em] text-muted">{box.label}</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular">{box.value}</p>
          </div>
        ))}
      </section>

      <section className="mt-4 rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Calibration</h2>
        {latest ? (
          <div className="mt-3 space-y-1 text-sm">
            <p>
              Brier score:{" "}
              <span className="font-mono font-semibold">
                {latest.brier != null ? Number(latest.brier).toFixed(4) : "-"}
              </span>
            </p>
            <p>
              Log loss:{" "}
              <span className="font-mono font-semibold">
                {latest.log_loss != null ? Number(latest.log_loss).toFixed(4) : "-"}
              </span>
            </p>
            <p className="text-muted">Last updated {latest.day}</p>
          </div>
        ) : (
          <p className="mt-3 text-sm leading-relaxed text-muted">
            Nothing settled yet. We have {all?.n ?? 0} logged prediction{(all?.n ?? 0) === 1 ? "" : "s"}.
            Calibration numbers appear after games finish and the nightly job scores them.
          </p>
        )}
      </section>

      <section className="mt-4 rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">How the numbers work</h2>
        <ul className="mt-3 space-y-2 text-sm leading-relaxed text-muted">
          <li>Team strength comes from a Dixon-Coles model over recent results, with form and head-to-head adjustments.</li>
          <li>The independent model probability is kept separate from the de-vigged bookmaker market benchmark.</li>
          <li>For settlement markets, full wins, half wins, pushes, half losses and full losses are tracked separately.</li>
          <li>Calibration measures the model's predicted probability of a full win against whether a full win actually occurred.</li>
          <li>Long accumulators are still long shots, even after trimming. The maths cannot change that.</li>
        </ul>
      </section>

      <p className="mt-5 flex items-start gap-2 text-xs leading-relaxed text-muted">
        <ShieldCheck size={14} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
        18+ only. Statistical estimates, not guarantees. Oddsense does not accept bets.
      </p>
    </main>
  );
}
