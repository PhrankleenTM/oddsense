import { users } from "@oddsense/db";
import { desc, ilike, or } from "drizzle-orm";
import { UserActions } from "@/components/admin-actions";
import { getDb } from "@/lib/db";

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  const term = q?.trim();
  const rows = await getDb()
    .select()
    .from(users)
    .where(term ? or(ilike(users.email, `%${term}%`), ilike(users.name, `%${term}%`)) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(50);

  return (
    <div className="space-y-4">
      <form className="flex gap-2">
        <input name="q" defaultValue={term} placeholder="Search email or name"
          className="h-10 min-w-0 flex-1 rounded-sm border border-line bg-surface px-3 text-sm" />
        <button type="submit" className="h-10 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-fg">Search</button>
      </form>

      <div className="overflow-x-auto rounded-lg border border-line bg-surface">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-line text-xs uppercase tracking-[0.04em] text-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">User</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">State</th>
              <th className="px-4 py-3 font-semibold">Joined</th>
              <th className="px-4 py-3 font-semibold">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-medium">{u.name ?? "-"}</p>
                  <p className="text-xs text-muted">{u.email}</p>
                </td>
                <td className="px-4 py-3 capitalize">{u.role}</td>
                <td className="px-4 py-3">
                  {u.suspended_at ? <span className="text-cut">suspended</span> : <span className="text-keep">active</span>}
                  {!u.emailVerified && <span className="ml-2 text-xs text-maybe">unverified</span>}
                </td>
                <td className="px-4 py-3 text-xs text-muted">{u.createdAt.toLocaleDateString()}</td>
                <td className="px-4 py-3">
                  <UserActions id={u.id} suspended={Boolean(u.suspended_at)} role={u.role} />
                </td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">No users found.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
