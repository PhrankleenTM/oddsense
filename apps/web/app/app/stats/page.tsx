import { ChartLine } from "lucide-react";
import Link from "next/link";
import { requireSession } from "@/lib/session";
import { userStats } from "@/lib/stats";

function formatOutcome(value: string | null) {
  const labels: Record<string, string> = {
    WON: "won",
    HALF_WON: "half-won",
    PUSH: "push",
    HALF_LOST: "half-lost",
    LOST: "lost",
  };

  return value ? labels[value] ?? value.toLowerCase().replaceAll("_", "-") : "-";
}

export default async function StatsPage() {
  const session = await requireSession();
  const stats = await userStats(session.user.id);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">Your stats</h1>
        <p className="mt-1 text-sm text-muted">How the model has done on the slips you tracked.</p>
      </div>

      {stats.settled === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-8 text-center">
          <ChartLine size={24} strokeWidth={1.75} aria-hidden className="mx-auto text-muted" />
          <p className="mt-3 text-sm font-semibold">Nothing settled yet.</p>
          <p className="mt-1 text-sm text-muted">
            Track a slip and we will score it once the games finish.
          </p>
          <Link href="/app/tracker" className="mt-4 inline-block rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-primary-fg">
            Open tracker
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { label: "Legs tracked", value: stats.totalLegs },
              { label: "Settled", value: stats.settled },
              { label: "Hit rate", value: stats.hitRate !== null ? `${(stats.hitRate * 100).toFixed(1)}%` : "-" },
              {
                label: "Streak",
                value: stats.streak.type
                  ? `${stats.streak.count} ${formatOutcome(stats.streak.type)}`
                  : "-",
              },
            ].map((box) => (
              <div key={box.label} className="rounded-lg border border-line bg-surface p-4">
                <p className="text-xs uppercase tracking-[0.04em] text-muted">{box.label}</p>
                <p className="mt-1 font-mono text-xl font-bold tabular">{box.value}</p>
              </div>
            ))}
          </div>

          <section className="rounded-lg border border-line bg-surface p-5">
            <h2 className="font-display text-lg font-semibold">Calibration by probability band</h2>
            <p className="mt-1 text-xs text-muted">
              Predicted is the model's average full-win probability; observed is the actual full-win rate.
            </p>
            <table className="mt-3 w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.04em] text-muted">
                <tr>
                  <th className="py-2 font-semibold">Band</th>
                  <th className="py-2 font-semibold">Legs</th>
                  <th className="py-2 font-semibold">Predicted</th>
                  <th className="py-2 font-semibold">Observed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {stats.bands.map((band) => (
                  <tr key={band.label}>
                    <td className="py-2 font-medium">{band.label}</td>
                    <td className="py-2 font-mono tabular">{band.n}</td>
                    <td className="py-2 font-mono tabular text-muted">
                      {band.predicted !== null ? `${(band.predicted * 100).toFixed(0)}%` : "-"}
                    </td>
                    <td className="py-2 font-mono tabular">
                      {band.hitRate !== null ? `${(band.hitRate * 100).toFixed(0)}%` : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}
