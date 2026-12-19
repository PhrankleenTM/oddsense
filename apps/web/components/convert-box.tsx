"use client";

import { cn } from "@/lib/utils";
import { ArrowRightLeft, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { ScanningTicket } from "./scanning-ticket";

const bookmakers = [
  { id: "sportybet", label: "Sportybet" },
  { id: "bet9ja", label: "Bet9ja" },
  { id: "betking", label: "BetKing" },
] as const;

type BookmakerId = (typeof bookmakers)[number]["id"];

type ConvertResult = {
  convertedCode: string | null;
  legCount: number;
  warnings: string[];
  note: string;
};

export function ConvertBox() {
  const [source, setSource] = useState<BookmakerId>("sportybet");
  const [target, setTarget] = useState<BookmakerId>("bet9ja");
  const [code, setCode] = useState("");
  const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConvertResult | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    if (!age) {
      setError("Confirm the 18+ box first.");
      return;
    }
    setBusy(true);
    setError(null);
    setResult(null);
    const startedAt = Date.now();
    try {
      await fetch("/api/v1/auth/guest", { method: "POST" });
      await fetch("/api/v1/auth/age-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const res = await fetch("/api/v1/convert", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmaker: source, code, targetBookmaker: target }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not convert.");
        return;
      }
      setResult(json.data);
    } catch {
      setError("Network problem. Try again.");
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 1300) await new Promise((resolve) => setTimeout(resolve, 1300 - elapsed));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="rounded-lg border border-line bg-surface p-4 sm:p-6">
        <div className="grid gap-4 sm:grid-cols-[1fr_auto_1fr] sm:items-end">
          <div>
            <p className="text-sm font-semibold">From</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {bookmakers.map((b) => (
                <button key={b.id} type="button" onClick={() => setSource(b.id)} aria-pressed={source === b.id}
                  className={cn("rounded-full border px-2.5 py-1.5 text-xs font-semibold", source === b.id ? "border-primary bg-primary/10 text-text" : "border-line text-muted")}>
                  {b.label}
                </button>
              ))}
            </div>
          </div>
          <ArrowRightLeft size={18} className="hidden text-muted sm:block" aria-hidden />
          <div>
            <p className="text-sm font-semibold">To</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {bookmakers.map((b) => (
                <button key={b.id} type="button" onClick={() => setTarget(b.id)} aria-pressed={target === b.id}
                  className={cn("rounded-full border px-2.5 py-1.5 text-xs font-semibold", target === b.id ? "border-primary bg-primary/10 text-text" : "border-line text-muted")}>
                  {b.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <label htmlFor="convert-code" className="mt-5 block text-sm font-semibold">Booking code</label>
        <input id="convert-code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
          placeholder="e.g. WRBLUE" autoComplete="off" spellCheck={false}
          className="mt-1 h-12 w-full rounded-sm border border-line bg-bg px-3 font-mono text-base tracking-wide" />

        <label className="mt-4 flex items-start gap-2 text-sm text-muted">
          <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
          <span>I confirm I am 18 years or older.</span>
        </label>

        {error && <p role="alert" className="mt-3 text-sm text-cut">{error}</p>}

        <button type="submit" disabled={busy || !code.trim()}
          className="mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-sm bg-primary text-sm font-semibold text-primary-fg disabled:opacity-60">
          <ArrowRightLeft size={16} aria-hidden />
          {busy ? "Converting" : "Convert code"}
        </button>
      </form>

      {busy && <ScanningTicket />}

      {result && (
        <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
          {result.convertedCode ? (
            <>
              <p className="text-sm text-muted">Your {target} code</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-wide text-accent">{result.convertedCode}</p>
              <p className="mt-1 text-xs text-muted">{result.legCount} legs. Odds come from {target} when you paste it there.</p>
            </>
          ) : (
            <p className="text-sm font-semibold">{result.note}</p>
          )}

          {result.warnings.length > 0 && (
            <ul className="mt-3 space-y-1.5">
              {result.warnings.map((w) => (
                <li key={w} className="flex items-start gap-2 text-xs text-muted">
                  <TriangleAlert size={13} aria-hidden className="mt-0.5 shrink-0 text-maybe" />
                  {w}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
