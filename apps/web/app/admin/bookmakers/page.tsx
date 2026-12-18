import { bookmakerHealth } from "@oddsense/db";
import { BookmakerToggle } from "@/components/admin-actions";
import { getDb } from "@/lib/db";

export default async function AdminBookmakersPage() {
  const rows = await getDb().select().from(bookmakerHealth);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Disable an adapter if a bookmaker blocks us. The circuit breaker opens automatically after repeated errors.
      </p>
      <ul className="space-y-3">
        {rows.map((b) => (
          <li key={b.bookmaker} className="rounded-lg border border-line bg-surface p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-display text-lg font-semibold capitalize">{b.bookmaker}</p>
                <p className="mt-0.5 text-xs text-muted">
                  {b.enabled ? "enabled" : "disabled"} - circuit {b.circuit_state} - {b.success_24h} ok / {b.failure_24h} failed
                </p>
                {b.last_error && <p className="mt-1 max-w-xl truncate text-xs text-cut">{b.last_error}</p>}
              </div>
              <BookmakerToggle bookmaker={b.bookmaker} enabled={b.enabled} circuitState={b.circuit_state} />
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
