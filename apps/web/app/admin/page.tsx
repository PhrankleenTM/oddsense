import { analyses, bookmakerHealth, payments, slips, users } from "@oddsense/db";
import { count, eq, gte, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";

export default async function AdminOverviewPage() {
  const db = getDb();
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

  const [userCount] = await db.select({ n: count() }).from(users);
  const [slipCount] = await db.select({ n: count() }).from(slips);
  const [analysisCount] = await db.select({ n: count() }).from(analyses).where(gte(analyses.created_at, since));
  const [revenue] = await db
    .select({ kobo: sql<number>`coalesce(sum(${payments.amount_kobo}), 0)::int` })
    .from(payments)
    .where(eq(payments.status, "success"));
  const bookmakers = await db.select().from(bookmakerHealth);

  const cards = [
    { label: "Users", value: userCount?.n ?? 0 },
    { label: "Slips", value: slipCount?.n ?? 0 },
    { label: "Analyses, 24h", value: analysisCount?.n ?? 0 },
    { label: "Revenue", value: `NGN ${((revenue?.kobo ?? 0) / 100).toLocaleString()}` },
  ];

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="rounded-lg border border-line bg-surface p-4">
            <p className="text-xs uppercase tracking-[0.04em] text-muted">{c.label}</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular">{c.value}</p>
          </div>
        ))}
      </div>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Bookmaker health</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {bookmakers.map((b) => (
            <li key={b.bookmaker} className="flex items-center justify-between py-2">
              <span className="font-medium capitalize">{b.bookmaker}</span>
              <span className="text-xs text-muted">
                {b.enabled ? "enabled" : "disabled"} - circuit {b.circuit_state} - {b.success_24h} ok / {b.failure_24h} fail
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Not connected yet</h2>
        <p className="mt-2 text-sm text-muted">
          Provider quota, LLM spend, job history and payments reconciliation appear here once those services exist.
        </p>
      </section>
    </div>
  );
}
