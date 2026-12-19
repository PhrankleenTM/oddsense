import { trackedLegs, trackedSlips } from "@oddsense/db";
import { and, eq } from "drizzle-orm";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

const outcomeStyle: Record<string, string> = {
  PENDING: "border-line text-muted",
  WON: "border-keep/40 bg-keep/10 text-keep",
  LOST: "border-cut/40 bg-cut/10 text-cut",
  PUSH: "border-line text-muted",
  VOID: "border-line text-muted",
};

export default async function TrackedSlipPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const session = await requireSession();
  const db = getDb();

  const [slip] = await db
    .select()
    .from(trackedSlips)
    .where(and(eq(trackedSlips.id, id), eq(trackedSlips.user_id, session.user.id)))
    .limit(1);
  if (!slip) notFound();

  const legs = await db.select().from(trackedLegs).where(eq(trackedLegs.tracked_slip_id, id));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/app/tracker" className="text-xs font-semibold text-link">
            Back to tracker
          </Link>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">{slip.label ?? "Tracked slip"}</h1>
          <p className="mt-1 text-sm text-muted">
            Saved {new Date(slip.created_at).toLocaleString()}. Status <span className="font-semibold text-text">{slip.status}</span>.
          </p>
        </div>
        <div className="rounded-md border border-line bg-surface px-4 py-3 text-right">
          <p className="text-xs text-muted">Odds</p>
          <p className="font-mono text-2xl font-bold tabular">{Number(slip.total_odds).toFixed(2)}</p>
          <p className="mt-1 text-xs text-muted">
            Chance at save <span className="font-mono font-semibold">{(Number(slip.joint_probability_at_save) * 100).toFixed(1)}%</span>
          </p>
        </div>
      </div>

      <section className="rounded-lg border border-line bg-surface">
        <h2 className="border-b border-line px-4 py-3 font-display text-lg font-semibold">Legs</h2>
        <ul className="divide-y divide-line">
          {legs.map((leg) => (
            <li key={leg.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">
                  {leg.home_name} <span className="font-normal text-muted">vs</span> {leg.away_name}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted">{leg.pick_label}</p>
                <p className="mt-1 font-mono text-xs tabular text-muted">
                  Model {leg.p_final ? `${(Number(leg.p_final) * 100).toFixed(0)}%` : "-"} at {Number(leg.odds).toFixed(2)}
                </p>
              </div>
              <span className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase ${outcomeStyle[leg.outcome] ?? outcomeStyle.PENDING}`}>
                {leg.outcome}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs text-muted">
        Settlement updates when the games finish. Stake is self reported only, Oddsense never handles money.
      </p>
    </div>
  );
}
