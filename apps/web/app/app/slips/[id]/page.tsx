import { slipLegs, slips } from "@oddsense/db";
import { and, eq, isNull } from "drizzle-orm";
import { CircleCheck, CircleHelp, CircleX, Scissors } from "lucide-react";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { FixMatch } from "@/components/fix-match";

export default async function SlipReviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await getSession();
  const db = getDb();

  const [slip] = await db
    .select()
    .from(slips)
    .where(and(eq(slips.id, id), eq(slips.user_id, session!.user.id), isNull(slips.deleted_at)))
    .limit(1);

  if (!slip) notFound();

  const legs = await db.select().from(slipLegs).where(eq(slipLegs.slip_id, id)).orderBy(slipLegs.position);
  const unanalysable = legs.filter((l) => !l.analysable);

  return (
    <div className="space-y-5 pb-28">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">{slip.bookmaker}</p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight">Code {slip.booking_code}</h1>
          <p className="mt-1 text-sm text-muted">
            {slip.leg_count} legs. Total odds{" "}
            <span className="font-mono font-semibold tabular">{Number(slip.total_odds ?? 0).toFixed(2)}</span>.
          </p>
        </div>
        <div className="rounded-md border border-line bg-surface px-3 py-2 text-right">
          <p className="text-xs text-muted">First kickoff</p>
          <p className="text-sm font-semibold">
            {slip.expires_at ? new Date(slip.expires_at).toLocaleString() : "Unknown"}
          </p>
        </div>
      </div>

      <section className="rounded-lg border border-line bg-surface">
        <h2 className="border-b border-line px-4 py-3 font-display text-lg font-semibold">
          Legs <span className="text-sm font-normal text-muted">({legs.length})</span>
        </h2>
        <ul className="divide-y divide-line">
          {legs.map((leg) => (
            <li key={leg.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {leg.home_raw} <span className="font-normal text-muted">vs</span> {leg.away_raw}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {leg.market_label_raw} - {leg.pick_label_raw}
                </p>
                <p className="mt-1 inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-[11px] font-semibold uppercase text-muted">
                  {leg.analysable ? (
                    <><CircleCheck size={11} aria-hidden /> Matched</>
                  ) : leg.unanalysable_reason === "UNSUPPORTED_MARKET" ? (
                    <><CircleHelp size={11} aria-hidden /> Market not mapped</>
                  ) : (
                    <><CircleX size={11} aria-hidden /> Unmatched game</>
                  )}
                </p>
                {!leg.fixture_id && <FixMatch slipId={slip.id} legId={leg.id} defaultQuery={leg.home_raw} />}
              </div>
              <span className="shrink-0 font-mono text-sm font-bold tabular">{Number(leg.odds).toFixed(2)}</span>
            </li>
          ))}
        </ul>
      </section>

      {unanalysable.length > 0 && (
        <section className="rounded-lg border border-line bg-surface p-4">
          <h2 className="font-display text-base font-semibold">Not analysable yet</h2>
          <p className="mt-1 text-sm text-muted">
            {unanalysable.length} legs need a fixture match or a supported market. Matching lands in M3.
          </p>
        </section>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-[720px] items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <p className="text-xs text-muted">Analysis lands in M6. The legs are read and stored already.</p>
          <button type="button" disabled className="flex h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-fg opacity-60">
            <Scissors size={16} strokeWidth={1.75} aria-hidden />
            Analyse
          </button>
        </div>
      </div>
    </div>
  );
}
