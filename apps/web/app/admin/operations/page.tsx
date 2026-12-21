export const dynamic = "force-dynamic";

import { auditLog, featureFlags, leagues, modelVersions } from "@oddsense/db";
import { desc } from "drizzle-orm";
import { ActionButton } from "@/components/admin-actions";
import { getDb } from "@/lib/db";

export default async function AdminOperationsPage() {
  const db = getDb();
  const [leagueRows, flagRows, modelRows, auditRows] = await Promise.all([
    db.select().from(leagues).orderBy(leagues.name).limit(40),
    db.select().from(featureFlags).orderBy(featureFlags.key),
    db.select().from(modelVersions).orderBy(desc(modelVersions.created_at)),
    db.select().from(auditLog).orderBy(desc(auditLog.id)).limit(20),
  ]);

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Leagues</h2>
        <p className="mt-1 text-xs text-muted">Enable a league for syncing, or switch it to market-only analysis.</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.04em] text-muted">
              <tr>
                <th className="py-2 font-semibold">League</th>
                <th className="py-2 font-semibold">Provider</th>
                <th className="py-2 font-semibold">Mode</th>
                <th className="py-2 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {leagueRows.map((l) => (
                <tr key={l.id}>
                  <td className="py-2 font-medium">{l.name}</td>
                  <td className="py-2 font-mono text-xs text-muted">{l.provider_id}</td>
                  <td className="py-2 text-xs text-muted">{l.enabled ? "enabled" : "off"} / {l.analysis_mode}</td>
                  <td className="py-2">
                    <div className="flex gap-2">
                      <ActionButton body={{ type: "league", id: l.id, enabled: !l.enabled }} label={l.enabled ? "Disable" : "Enable"} />
                      <ActionButton body={{ type: "league", id: l.id, analysisMode: l.analysis_mode === "full" ? "market_only" : "full" }} label={l.analysis_mode === "full" ? "Market only" : "Full model"} />
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Feature flags</h2>
        <ul className="mt-3 divide-y divide-line">
          {flagRows.map((f) => (
            <li key={f.key} className="flex items-center justify-between py-2 text-sm">
              <span className="font-mono text-xs">{f.key}</span>
              <div className="flex items-center gap-3">
                <span className={f.enabled ? "text-keep" : "text-muted"}>{f.enabled ? "on" : "off"}</span>
                <ActionButton body={{ type: "flag", key: f.key, enabled: !f.enabled }} label={f.enabled ? "Turn off" : "Turn on"} />
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Model versions</h2>
        <ul className="mt-3 divide-y divide-line">
          {modelRows.map((m) => (
            <li key={m.version} className="flex items-center justify-between py-2 text-sm">
              <span className="font-mono text-xs">{m.version}</span>
              <div className="flex items-center gap-3">
                <span className={m.is_active ? "text-keep" : "text-muted"}>{m.is_active ? "active" : "inactive"}</span>
                {!m.is_active && <ActionButton body={{ type: "model", version: m.version }} label="Activate" tone="primary" />}
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Audit log</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {auditRows.map((a) => (
            <li key={a.id} className="flex items-center justify-between gap-3 py-2">
              <span className="font-medium">{a.action}</span>
              <span className="truncate text-xs text-muted">
                {a.target_type ?? ""} {a.target_id ?? ""} - {a.created_at.toLocaleString()}
              </span>
            </li>
          ))}
          {auditRows.length === 0 && <li className="py-4 text-center text-muted">No admin actions yet.</li>}
        </ul>
      </section>
    </div>
  );
}
