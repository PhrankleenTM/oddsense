"use client";

import { cn } from "@/lib/utils";
import { Search, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Fixture = {
  id: string;
  home: string;
  away: string;
  league: string;
  kickoffAt: string;
};

export function FixMatch({ slipId, legId, defaultQuery }: { slipId: string; legId: string; defaultQuery: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(defaultQuery);
  const [fixtures, setFixtures] = useState<Fixture[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function search() {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/fixtures/search?q=${encodeURIComponent(query)}`);
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? "Search failed.");
      setFixtures([]);
      return;
    }
    setFixtures(json.data ?? []);
  }

  async function choose(fixtureId: string) {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/v1/slips/${slipId}/legs/${legId}/match`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fixtureId }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not match.");
      return;
    }
    setOpen(false);
    router.refresh();
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold text-link">
        Fix match
      </button>
    );
  }

  return (
    <div className="mt-2 w-full rounded-md border border-line bg-bg p-3">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">Find the game</span>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="text-muted hover:text-text">
          <X size={14} aria-hidden />
        </button>
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void search();
            }
          }}
          className="h-9 min-w-0 flex-1 rounded-sm border border-line bg-surface px-2 text-sm"
          placeholder="Team name"
        />
        <button
          type="button"
          onClick={() => void search()}
          disabled={busy || !query.trim()}
          className="flex h-9 items-center gap-1.5 rounded-sm bg-primary px-3 text-xs font-semibold text-primary-fg disabled:opacity-60"
        >
          <Search size={13} aria-hidden />
          Search
        </button>
      </div>

      {error && <p role="alert" className="mt-2 text-xs text-cut">{error}</p>}

      {fixtures && fixtures.length === 0 && !error && <p className="mt-2 text-xs text-muted">No games found.</p>}

      {fixtures && fixtures.length > 0 && (
        <ul className="mt-2 max-h-56 divide-y divide-line overflow-y-auto">
          {fixtures.map((f) => (
            <li key={f.id}>
              <button
                type="button"
                disabled={busy}
                onClick={() => void choose(f.id)}
                className={cn("flex w-full items-center justify-between gap-2 py-2 text-left text-xs hover:bg-surface")}
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold">{f.home} vs {f.away}</span>
                  <span className="block truncate text-muted">{f.league} - {new Date(f.kickoffAt).toLocaleString()}</span>
                </span>
                <span className="shrink-0 font-semibold text-link">Pick</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
