import { analyses, slips } from "@oddsense/db";
import { desc, eq } from "drizzle-orm";
import { History } from "lucide-react";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

export default async function HistoryPage() {
  const session = await requireSession();
  const rows = await getDb()
    .select({ analysis: analyses, slip: slips })
    .from(analyses)
    .innerJoin(slips, eq(slips.id, analyses.slip_id))
    .where(eq(analyses.user_id, session.user.id))
    .orderBy(desc(analyses.created_at))
    .limit(50);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">History</h1>
        <p className="mt-1 text-sm text-muted">Every analysis you ran, newest first.</p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-8 text-center">
          <History size={24} strokeWidth={1.75} aria-hidden className="mx-auto text-muted" />
          <p className="mt-3 text-sm font-semibold">Nothing analysed yet.</p>
          <p className="mt-1 text-sm text-muted">Import a slip and tap Analyse.</p>
          <Link href="/app/import" className="mt-4 inline-block rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-primary-fg">
            Import a slip
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ analysis, slip }) => (
            <li key={analysis.id}>
              <Link
                href={`/app/analyses/${analysis.id}`}
                className="block rounded-lg border border-line bg-surface p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-semibold">
                    {slip.title ?? `${slip.bookmaker ?? "Slip"} ${slip.booking_code ?? ""}`}
                  </p>
                  <span className="shrink-0 rounded-full border border-line px-2 py-0.5 text-[11px] font-bold uppercase text-muted">
                    {analysis.status}
                  </span>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-muted">
                  <span>
                    Odds{" "}
                    <span className="font-mono font-bold tabular text-text">
                      {analysis.total_odds ? Number(analysis.total_odds).toFixed(2) : "-"}
                    </span>
                  </span>
                  <span>
                    Chance{" "}
                    <span className="font-mono font-bold tabular text-text">
                      {analysis.joint_probability ? `${(Number(analysis.joint_probability) * 100).toFixed(1)}%` : "-"}
                    </span>
                  </span>
                  <span>{slip.leg_count} legs</span>
                  <span>{new Date(analysis.created_at).toLocaleString()}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
