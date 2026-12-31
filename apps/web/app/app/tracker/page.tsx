import { trackedSlips } from "@oddsense/db";
import { desc, eq } from "drizzle-orm";
import Link from "next/link";
import { ChartLine } from "lucide-react";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

const statusStyle: Record<string, string> = {
  PENDING: "text-muted border-line",
  WON: "text-keep border-keep/40 bg-keep/10",
  LOST: "text-cut border-cut/40 bg-cut/10",
  PARTIAL: "text-maybe border-maybe/40 bg-maybe/10",
  PUSH: "text-muted border-line",
  VOID: "text-muted border-line",
};

export default async function TrackerPage() {
  const session = await requireSession();

  const rows = await getDb()
    .select()
    .from(trackedSlips)
    .where(eq(trackedSlips.user_id, session.user.id))
    .orderBy(desc(trackedSlips.created_at));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Tracker
        </h1>
        <p className="mt-1 text-sm text-muted">
          Slips you saved, with what the model predicted at the time.
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="rounded-lg border border-line bg-surface p-8 text-center">
          <ChartLine
            size={24}
            strokeWidth={1.75}
            aria-hidden
            className="mx-auto text-muted"
          />
          <p className="mt-3 text-sm font-semibold">Nothing tracked yet.</p>
          <p className="mt-1 text-sm text-muted">
            Save a slip and we will tell you how it did.
          </p>
          <Link
            href="/app/import"
            className="mt-4 inline-block rounded-sm bg-primary px-4 py-2 text-sm font-semibold text-primary-fg"
          >
            Import a slip
          </Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id}>
              <Link
                href={`/app/tracker/${row.id}`}
                className="block rounded-lg border border-line bg-surface p-4 transition-colors hover:border-primary/40"
              >
                <div className="flex items-center justify-between gap-3">
                  <p className="truncate text-sm font-semibold">
                    {row.label ?? "Tracked slip"}
                  </p>
                  <span
                    className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold uppercase ${
                      statusStyle[row.status] ?? statusStyle.PENDING
                    }`}
                  >
                    {row.status}
                  </span>
                </div>

                <div className="mt-2 flex items-center gap-4 text-xs text-muted">
                  <span>
                    Odds{" "}
                    <span className="font-mono font-bold tabular text-text">
                      {Number(row.total_odds).toFixed(2)}
                    </span>
                  </span>

                  <span>
                    Chance at save{" "}
                    <span className="font-mono font-bold tabular text-text">
                      {(
                        Number(row.joint_probability_at_save) * 100
                      ).toFixed(1)}
                      %
                    </span>
                  </span>

                  <span>{new Date(row.created_at).toLocaleDateString()}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
