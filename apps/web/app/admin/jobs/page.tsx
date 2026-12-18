import { jobRuns } from "@oddsense/db";
import { desc } from "drizzle-orm";
import { getDb } from "@/lib/db";

export default async function AdminJobsPage() {
  const rows = await getDb().select().from(jobRuns).orderBy(desc(jobRuns.started_at)).limit(50);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Background job history. The settlement job runs from `POST /api/v1/internal/cron/settle` with the cron secret.
      </p>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-[0.04em] text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Job</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Started</th>
              <th className="px-4 py-3 font-semibold">Finished</th>
              <th className="px-4 py-3 font-semibold">Stats</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-medium">{r.job}</td>
                <td className={`px-4 py-3 ${r.status === "ok" ? "text-keep" : r.status === "failed" ? "text-cut" : "text-maybe"}`}>{r.status}</td>
                <td className="px-4 py-3 text-xs text-muted">{r.started_at.toLocaleString()}</td>
                <td className="px-4 py-3 text-xs text-muted">{r.finished_at?.toLocaleString() ?? "-"}</td>
                <td className="px-4 py-3 font-mono text-xs text-muted">{r.stats ? JSON.stringify(r.stats) : r.error ?? "-"}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">No job runs yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
