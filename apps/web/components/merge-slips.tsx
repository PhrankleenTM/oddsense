"use client";

import { GitMerge } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Slip = {
  id: string;
  bookmaker: string | null;
  code: string | null;
  title: string | null;
  totalOdds: number | null;
  legCount: number;
  createdAt: string;
};

export function MergeSlips() {
  const router = useRouter();
  const [slips, setSlips] = useState<Slip[]>([]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/v1/slips?limit=50")
      .then((r) => r.json())
      .then((json) => setSlips(json.data ?? []))
      .catch(() => setSlips([]));
  }, []);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else if (next.size < 5) next.add(id);
      return next;
    });
  }

  async function merge() {
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/slips/merge", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ slipIds: [...selected], conflictPolicy: "higher_odds" }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not merge.");
      return;
    }
    router.push(`/app/slips/${json.data.id}`);
    router.refresh();
  }

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <p className="text-sm text-muted">
          Pick 2 to 5 slips. The same game and market is kept once, with the higher odds.
        </p>

        {slips.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No slips yet. Import one first.</p>
        ) : (
          <ul className="mt-3 max-h-80 divide-y divide-line overflow-y-auto">
            {slips.map((slip) => (
              <li key={slip.id}>
                <label className="flex cursor-pointer items-center gap-3 py-2.5 text-sm">
                  <input
                    type="checkbox"
                    checked={selected.has(slip.id)}
                    onChange={() => toggle(slip.id)}
                    className="h-4 w-4 accent-[var(--primary)]"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {slip.title ?? `${slip.bookmaker ?? "Slip"} ${slip.code ?? ""}`}
                    </span>
                    <span className="block truncate text-xs text-muted">
                      {slip.legCount} legs, {slip.totalOdds ? slip.totalOdds.toFixed(2) : "-"} odds,{" "}
                      {new Date(slip.createdAt).toLocaleDateString()}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-cut">{error}</p>}

        <button
          type="button"
          onClick={() => void merge()}
          disabled={busy || selected.size < 2}
          className="mt-4 flex h-11 w-full items-center justify-center gap-2 rounded-sm bg-primary text-sm font-semibold text-primary-fg disabled:opacity-60"
        >
          <GitMerge size={16} aria-hidden />
          {busy ? "Merging" : `Merge ${selected.size || ""} slips`}
        </button>
      </div>
    </div>
  );
}
