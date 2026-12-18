"use client";

import { ScanningTicket } from "./scanning-ticket";
import { cn } from "@/lib/utils";
import { CircleX, ScanSearch, Ticket } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

type Bookmaker = {
  id: "sportybet" | "bet9ja" | "betking";
  displayName: string;
  enabled: boolean;
  supportsExport: boolean;
  codeHint: string;
  status: "ok" | "degraded" | "down";
};

type ImportedLeg = {
  id: string;
  homeRaw: string;
  awayRaw: string;
  pickLabel: string;
  odds: number;
  marketKey: string | null;
};

type ImportedSlip = {
  id: string;
  bookmaker: string;
  code: string;
  totalOdds: number;
  legCount: number;
  expiresAt: string | null;
  legs: ImportedLeg[];
};

const errorCopy: Record<string, string> = {
  CODE_NOT_FOUND: "We could not read that code. Check it and try again.",
  CODE_EXPIRED: "This code has expired. Codes lapse when the first game kicks off.",
  UPSTREAM_UNAVAILABLE: "That bookmaker is not responding right now. Try again or enter the slip manually.",
  UPSTREAM_CHANGED: "That bookmaker changed something on their side. We have been notified.",
  RATE_LIMITED: "Too many tries. Wait a minute and try again.",
  UNSUPPORTED_SPORT: "That slip has a sport we cannot read yet.",
  AGE_NOT_CONFIRMED: "Confirm the 18+ box first.",
  VALIDATION_ERROR: "Check the bookmaker and code.",
};

const dotClass: Record<Bookmaker["status"], string> = {
  ok: "bg-keep",
  degraded: "bg-maybe",
  down: "bg-cut",
};

export function SlipImport({ context }: { context: "guest" | "app" }) {
  const router = useRouter();
  const [bookmakers, setBookmakers] = useState<Bookmaker[]>([]);
  const [bookmaker, setBookmaker] = useState<Bookmaker["id"]>("sportybet");
  const [code, setCode] = useState("");
  const [age, setAge] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ImportedSlip | null>(null);

  useEffect(() => {
    fetch("/api/v1/bookmakers")
      .then((r) => r.json())
      .then((json) => setBookmakers(json.data ?? []))
      .catch(() => setBookmakers([]));
  }, []);

  const selected = bookmakers.find((b) => b.id === bookmaker);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!code.trim()) return;
    const startedAt = Date.now();
    setBusy(true);
    setError(null);
    setResult(null);

    try {
      if (!age) {
        setError(errorCopy.AGE_NOT_CONFIRMED!);
        return;
      }
      await fetch("/api/v1/auth/guest", { method: "POST" });
      await fetch("/api/v1/auth/age-confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmed: true }),
      });
      const res = await fetch("/api/v1/slips/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bookmaker, code }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(errorCopy[json?.error?.code] ?? json?.error?.message ?? "Something went wrong.");
        return;
      }
      if (context === "app") {
        router.push(`/app/slips/${json.data.id}`);
        router.refresh();
        return;
      }
      setResult(json.data);
    } catch {
      setError("Network problem. Check your connection and try again.");
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 1600) await new Promise((resolve) => setTimeout(resolve, 1600 - elapsed));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      <form onSubmit={submit} className="rounded-lg border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Choose bookmaker">
          {(bookmakers.length ? bookmakers : ([{ id: "sportybet", displayName: "Sportybet", status: "ok", enabled: true }] as Bookmaker[])).map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => setBookmaker(b.id)}
              aria-pressed={bookmaker === b.id}
              className={cn(
                "flex items-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition-colors",
                bookmaker === b.id
                  ? "border-primary bg-primary/10 text-text"
                  : "border-line bg-transparent text-muted hover:text-text",
              )}
            >
              <span aria-hidden className={cn("h-2 w-2 rounded-full", dotClass[b.status])} />
              {b.displayName}
            </button>
          ))}
        </div>

        <label htmlFor="booking-code" className="mt-5 block text-sm font-semibold">
          Paste your booking code
        </label>
        <div className="mt-2 flex flex-col gap-2 sm:flex-row">
          <input
            id="booking-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
            placeholder="e.g. W5EGLZ"
            autoComplete="off"
            spellCheck={false}
            inputMode="text"
            className="h-12 flex-1 rounded-sm border border-line bg-bg px-3 font-mono text-base tracking-wide text-text placeholder:text-muted/70"
          />
          <button
            type="submit"
            disabled={busy || !code.trim() || selected?.status === "down"}
            className="flex h-12 items-center justify-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
          >
            <ScanSearch size={18} strokeWidth={1.75} aria-hidden />
            {busy ? "Reading slip" : "Analyse my slip"}
          </button>
        </div>

        <label className="mt-4 flex items-start gap-2 text-sm text-muted">
          <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
          <span>I confirm I am 18 years or older.</span>
        </label>

        {error && (
          <p role="alert" className="mt-3 flex items-start gap-2 text-sm text-cut">
            <CircleX size={16} strokeWidth={1.75} aria-hidden className="mt-0.5 shrink-0" />
            {error}
          </p>
        )}
      </form>

      {busy && <ScanningTicket />}

      {result && (
        <div className="rounded-lg border border-line bg-surface p-4 sm:p-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Slip read</h2>
            <span className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold uppercase text-muted">
              {result.bookmaker}
            </span>
          </div>
          <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
            <div>
              <dt className="text-muted">Total odds</dt>
              <dd className="mt-0.5 font-mono text-lg font-bold tabular">{result.totalOdds.toFixed(2)}</dd>
            </div>
            <div>
              <dt className="text-muted">Legs</dt>
              <dd className="mt-0.5 font-mono text-lg font-bold tabular">{result.legCount}</dd>
            </div>
            <div>
              <dt className="text-muted">First kickoff</dt>
              <dd className="mt-0.5 text-sm font-medium">
                {result.expiresAt ? new Date(result.expiresAt).toLocaleString() : "Unknown"}
              </dd>
            </div>
          </dl>

          <ul className="mt-4 divide-y divide-line">
            {result.legs.slice(0, 5).map((leg) => (
              <li key={leg.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span className="min-w-0 truncate">
                  <span className="font-medium">{leg.homeRaw}</span>
                  <span className="text-muted"> vs </span>
                  <span className="font-medium">{leg.awayRaw}</span>
                  <span className="block truncate text-xs text-muted">{leg.pickLabel}</span>
                </span>
                <span className="font-mono font-semibold tabular">{leg.odds.toFixed(2)}</span>
              </li>
            ))}
          </ul>
          {result.legs.length > 5 && <p className="mt-1 text-xs text-muted">and {result.legs.length - 5} more</p>}

          <div className="relative mt-5 overflow-hidden rounded-md border border-line p-4">
            <div aria-hidden className="pointer-events-none select-none blur-[6px]">
              <p className="text-xs font-semibold uppercase tracking-[0.04em] text-muted">Cut preview</p>
              <div className="mt-2 flex items-center justify-between">
                <span className="font-mono text-2xl font-bold">128.40</span>
                <span className="font-mono text-2xl font-bold text-keep">3.2%</span>
              </div>
              <p className="mt-1 text-sm text-muted">7 legs kept. 4.1x better than your original slip.</p>
            </div>
            <div className="absolute inset-0 flex flex-col items-center justify-center bg-bg/60 p-3 text-center">
              <Ticket size={18} strokeWidth={1.75} aria-hidden className="text-primary" />
              <p className="mt-1 text-sm font-semibold">Create an account to save and cut this slip</p>
              <a href="/signup" className="mt-2 text-sm font-semibold text-link">Sign up free</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
