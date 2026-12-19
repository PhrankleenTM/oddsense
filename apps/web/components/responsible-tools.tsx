"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function ResponsibleTools({
  dailyLimit,
  cooloffUntil,
}: {
  dailyLimit: number | null;
  cooloffUntil: string | null;
}) {
  const router = useRouter();
  const [limit, setLimit] = useState(dailyLimit?.toString() ?? "");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function saveLimit() {
    setBusy(true);
    const res = await fetch("/api/v1/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dailyAnalysisLimit: limit ? Number(limit) : null }),
    });
    setBusy(false);
    setMessage(res.ok ? "Daily limit saved." : "Could not save the limit.");
    router.refresh();
  }

  async function cooloff(hours: number) {
    setBusy(true);
    const res = await fetch("/api/v1/me/cooloff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hours }),
    });
    const json = await res.json();
    setBusy(false);
    setMessage(res.ok ? `Cool off active until ${new Date(json.data.cooloffUntil).toLocaleString()}.` : "Could not start the cool off.");
    router.refresh();
  }

  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="font-display text-lg font-semibold">Responsible use</h2>

      <label htmlFor="daily-limit" className="mt-4 block text-sm font-semibold">Daily analysis limit</label>
      <p className="mt-0.5 text-xs text-muted">A personal cap on how many slips you analyse in a day.</p>
      <div className="mt-2 flex gap-2">
        <input
          id="daily-limit"
          type="number"
          min={1}
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          placeholder="No limit"
          className="h-10 w-32 rounded-sm border border-line bg-bg px-3 font-mono text-sm"
        />
        <button type="button" onClick={() => void saveLimit()} disabled={busy}
          className="h-10 rounded-sm border border-line px-3 text-sm font-semibold text-muted hover:text-text disabled:opacity-60">
          Save
        </button>
      </div>

      <p className="mt-5 text-sm font-semibold">Cool off</p>
      <p className="mt-0.5 text-xs text-muted">
        {cooloffUntil ? `Active until ${new Date(cooloffUntil).toLocaleString()}.` : "Pause your account for a while. You cannot shorten it yourself."}
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {[24, 72, 168].map((h) => (
          <button key={h} type="button" onClick={() => void cooloff(h)} disabled={busy}
            className="h-9 rounded-sm border border-line px-3 text-xs font-semibold text-muted hover:text-text disabled:opacity-60">
            {h === 24 ? "24 hours" : h === 72 ? "3 days" : "7 days"}
          </button>
        ))}
      </div>

      {message && <p role="status" className="mt-3 text-xs text-muted">{message}</p>}
    </section>
  );
}
