"use client";

import { Plus, Search, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Fixture = { id: string; home: string; away: string; league: string; kickoffAt: string };

type Leg = {
  fixtureId: string;
  match: string;
  marketKey: string;
  pickKey: string;
  marketLabel: string;
  pickLabel: string;
  odds: number;
};

const markets = [
  { key: "1X2:HOME", label: "Home win" },
  { key: "1X2:DRAW", label: "Draw" },
  { key: "1X2:AWAY", label: "Away win" },
  { key: "DC:1X", label: "Home or Draw" },
  { key: "DC:12", label: "Home or Away" },
  { key: "DC:X2", label: "Draw or Away" },
  { key: "OU:2.5:OVER", label: "Over 2.5" },
  { key: "OU:2.5:UNDER", label: "Under 2.5" },
  { key: "BTTS:YES", label: "Both teams score" },
  { key: "BTTS:NO", label: "Not both teams score" },
];

function marketLabel(key: string) {
  return markets.find((m) => m.key === key)?.label ?? key;
}

export function ManualBuilder() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Fixture[] | null>(null);
  const [selected, setSelected] = useState<Fixture | null>(null);
  const [market, setMarket] = useState("1X2:HOME");
  const [odds, setOdds] = useState("1.50");
  const [legs, setLegs] = useState<Leg[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    if (!query.trim()) return;
    const res = await fetch(`/api/v1/fixtures/search?q=${encodeURIComponent(query)}`);
    const json = await res.json();
    setResults(res.ok ? json.data : []);
    if (!res.ok) setError(json?.error?.message ?? "Search failed.");
  }

  function addLeg() {
    if (!selected) return;
    const value = Number(odds);
    if (!Number.isFinite(value) || value <= 1) {
      setError("Odds must be greater than 1.");
      return;
    }
    setLegs((prev) => [
      ...prev,
      {
        fixtureId: selected.id,
        match: `${selected.home} vs ${selected.away}`,
        marketKey: market,
        pickKey: market,
        marketLabel: marketLabel(market),
        pickLabel: marketLabel(market),
        odds: value,
      },
    ]);
    setSelected(null);
    setError(null);
  }

  async function create() {
    if (legs.length === 0) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/slips/manual", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title: "Manual slip", legs }),
    });
    const json = await res.json();
    setBusy(false);
    if (!res.ok) {
      setError(json?.error?.message ?? "Could not create the slip.");
      return;
    }
    router.push(`/app/slips/${json.data.id}`);
    router.refresh();
  }

  const totalOdds = legs.reduce((acc, l) => acc * l.odds, 1);

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <label htmlFor="fixture-search" className="block text-sm font-semibold">Find a game</label>
        <div className="mt-2 flex gap-2">
          <input id="fixture-search" value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void search(); } }}
            placeholder="Team name, e.g. Arsenal"
            className="h-11 min-w-0 flex-1 rounded-sm border border-line bg-bg px-3 text-sm" />
          <button type="button" onClick={() => void search()}
            className="flex h-11 items-center gap-1.5 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-fg">
            <Search size={15} aria-hidden /> Search
          </button>
        </div>

        {results && (
          <ul className="mt-3 max-h-56 divide-y divide-line overflow-y-auto">
            {results.length === 0 && <li className="py-3 text-sm text-muted">No games found.</li>}
            {results.map((f) => (
              <li key={f.id}>
                <button type="button" onClick={() => setSelected(f)}
                  className={`flex w-full items-center justify-between gap-2 py-2 text-left text-sm hover:bg-bg ${selected?.id === f.id ? "text-primary" : ""}`}>
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{f.home} vs {f.away}</span>
                    <span className="block truncate text-xs text-muted">{f.league} - {new Date(f.kickoffAt).toLocaleString()}</span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold">{selected?.id === f.id ? "Selected" : "Pick"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}

        {selected && (
          <div className="mt-4 grid gap-3 rounded-md border border-line bg-bg p-3 sm:grid-cols-[1fr_100px_auto] sm:items-end">
            <div>
              <p className="text-xs font-semibold text-muted">{selected.home} vs {selected.away}</p>
              <label htmlFor="market" className="mt-1 block text-xs font-semibold">Market</label>
              <select id="market" value={market} onChange={(e) => setMarket(e.target.value)}
                className="mt-1 h-10 w-full rounded-sm border border-line bg-surface px-2 text-sm">
                {markets.map((m) => <option key={m.key} value={m.key}>{m.label}</option>)}
              </select>
            </div>
            <div>
              <label htmlFor="odds" className="block text-xs font-semibold">Odds</label>
              <input id="odds" type="number" step="0.01" min="1.01" value={odds} onChange={(e) => setOdds(e.target.value)}
                className="mt-1 h-10 w-full rounded-sm border border-line bg-surface px-2 font-mono text-sm" />
            </div>
            <button type="button" onClick={addLeg}
              className="flex h-10 items-center justify-center gap-1.5 rounded-sm bg-primary px-3 text-sm font-semibold text-primary-fg">
              <Plus size={15} aria-hidden /> Add
            </button>
          </div>
        )}

        {error && <p role="alert" className="mt-3 text-sm text-cut">{error}</p>}
      </section>

      <section className="rounded-lg border border-line bg-surface p-4 sm:p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Your slip</h2>
          <span className="font-mono text-sm font-bold tabular">{legs.length} legs, {totalOdds.toFixed(2)} odds</span>
        </div>

        {legs.length === 0 ? (
          <p className="mt-3 text-sm text-muted">Add games above. Nothing is placed, this only builds a slip to analyse.</p>
        ) : (
          <ul className="mt-3 divide-y divide-line">
            {legs.map((leg, i) => (
              <li key={`${leg.fixtureId}-${i}`} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{leg.match}</span>
                  <span className="block truncate text-xs text-muted">{leg.marketLabel}</span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="font-mono font-semibold tabular">{leg.odds.toFixed(2)}</span>
                  <button type="button" aria-label="Remove leg" onClick={() => setLegs((prev) => prev.filter((_, j) => j !== i))}
                    className="text-muted hover:text-cut">
                    <Trash2 size={14} aria-hidden />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        )}

        <button type="button" onClick={() => void create()} disabled={busy || legs.length === 0}
          className="mt-4 h-11 w-full rounded-sm bg-primary text-sm font-semibold text-primary-fg disabled:opacity-60">
          {busy ? "Creating" : "Create slip"}
        </button>
      </section>
    </div>
  );
}
