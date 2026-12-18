"use client";

import { ScanSearch, ClipboardPaste } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

const bookmakers = [
  { id: "sportybet", label: "Sportybet" },
  { id: "bet9ja", label: "Bet9ja" },
  { id: "betking", label: "BetKing" },
] as const;

export function ImportBox() {
  const [bookmaker, setBookmaker] = useState<(typeof bookmakers)[number]["id"]>("sportybet");
  const [code, setCode] = useState("");
  const [note, setNote] = useState<string | null>(null);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setNote("Import is not connected yet. It lands in milestone M2.");
  }

  return (
    <form
      onSubmit={submit}
      className="rounded-lg border border-line bg-surface p-4 shadow-[var(--shadow-card)] sm:p-6"
    >
      <div className="flex flex-wrap gap-2" role="group" aria-label="Choose bookmaker">
        {bookmakers.map((b) => (
          <button
            key={b.id}
            type="button"
            onClick={() => setBookmaker(b.id)}
            aria-pressed={bookmaker === b.id}
            className={cn(
              "rounded-full border px-3 py-2 text-sm font-semibold transition-colors",
              bookmaker === b.id
                ? "border-primary bg-primary/10 text-text"
                : "border-line bg-transparent text-muted hover:text-text",
            )}
          >
            {b.label}
          </button>
        ))}
      </div>

      <label htmlFor="booking-code" className="mt-5 block text-sm font-semibold">
        Paste your booking code
      </label>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <input
            id="booking-code"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. W5EGLZ"
            autoComplete="off"
            spellCheck={false}
            className="h-12 w-full rounded-sm border border-line bg-bg pl-3 pr-11 font-mono text-base tracking-wide text-text placeholder:text-muted/70"
          />
          <ClipboardPaste
            size={17}
            strokeWidth={1.75}
            aria-hidden
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-muted"
          />
        </div>
        <button
          type="submit"
          className="flex h-12 items-center justify-center gap-2 rounded-sm bg-primary px-5 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover"
        >
          <ScanSearch size={18} strokeWidth={1.75} aria-hidden />
          Analyse my slip
        </button>
      </div>

      {note && (
        <p role="status" className="mt-3 text-sm text-muted">
          {note}
        </p>
      )}
    </form>
  );
}
