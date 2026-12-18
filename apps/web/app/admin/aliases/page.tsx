import { teamAliases, teams } from "@oddsense/db";
import { desc, eq } from "drizzle-orm";
import { AliasActions } from "@/components/admin-actions";
import { getDb } from "@/lib/db";

export default async function AdminAliasesPage() {
  const rows = await getDb()
    .select({
      id: teamAliases.id,
      alias: teamAliases.alias,
      source: teamAliases.source,
      status: teamAliases.status,
      team: teams.name,
      createdAt: teamAliases.created_at,
    })
    .from(teamAliases)
    .innerJoin(teams, eq(teams.id, teamAliases.team_id))
    .orderBy(desc(teamAliases.created_at))
    .limit(100);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Pending aliases come from manual matches and user fixes. Approving one makes future slips match automatically.
      </p>
      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-[0.04em] text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Alias</th>
              <th className="px-4 py-3 font-semibold">Team</th>
              <th className="px-4 py-3 font-semibold">Source</th>
              <th className="px-4 py-3 font-semibold">Added</th>
              <th className="px-4 py-3 font-semibold">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="px-4 py-3 font-medium">{r.alias}</td>
                <td className="px-4 py-3">{r.team}</td>
                <td className="px-4 py-3 text-xs text-muted">{r.source}</td>
                <td className="px-4 py-3 text-xs text-muted">{r.createdAt.toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  <AliasActions id={r.id} status={r.status} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">No aliases yet.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
