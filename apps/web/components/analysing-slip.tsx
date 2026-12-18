"use client";

import { Scissors } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

const messages = [
  "Reading every leg",
  "Weighing the chances",
  "Cutting the nonsense",
  "Building your frontier",
];

const ROWS = 5;

export function AnalysingSlip() {
  const [step, setStep] = useState(0);
  const [message, setMessage] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setStep((s) => (s + 1) % (ROWS + 2)), 750);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const timer = setInterval(() => setMessage((m) => (m + 1) % messages.length), 1500);
    return () => clearInterval(timer);
  }, []);

  const cut = Math.min(step, ROWS);

  return (
    <div role="status" aria-live="polite" className="w-full max-w-sm rounded-lg border border-line bg-surface p-5 shadow-[var(--shadow-card)]">
      <div className="flex items-center justify-between">
        <p className="font-display text-sm font-bold uppercase tracking-[0.08em] text-muted">Analysing</p>
        <div className="flex items-center gap-2 font-mono text-xs font-bold tabular">
          <span className="text-keep">{ROWS - cut} kept</span>
          <span className="text-muted">/</span>
          <span className="text-cut">{cut} cut</span>
        </div>
      </div>

      <div className="relative mt-4 overflow-hidden rounded-md border border-line bg-bg px-3 py-2">
        <div className="space-y-2">
          {Array.from({ length: ROWS }, (_, i) => {
            const isCut = i < cut;
            const isActive = i === cut;
            return (
              <div
                key={i}
                className={cn(
                  "relative flex items-center justify-between gap-3 rounded-sm border px-2.5 py-2 transition-all duration-500",
                  isCut ? "border-dashed border-cut/40 opacity-40" : "border-line",
                  isActive && "border-primary/50 bg-primary/5",
                )}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className={cn("h-1.5 rounded-full", isCut ? "bg-cut/40" : "bg-line")} style={{ width: `${70 - i * 7}%` }} />
                  <div className={cn("h-1 rounded-full", isCut ? "bg-cut/30" : "bg-line/60")} style={{ width: `${45 - i * 4}%` }} />
                </div>
                <span className={cn("shrink-0 font-mono text-[11px] font-bold tabular", isCut ? "text-cut line-through" : "text-muted")}>
                  {(1.15 + i * 0.21).toFixed(2)}
                </span>
                {isCut && (
                  <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-sm">
                    <span className="absolute left-0 top-1/2 h-px w-full -rotate-6 bg-cut/70" />
                  </span>
                )}
              </div>
            );
          })}
        </div>

        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 flex items-center transition-all duration-500 ease-out"
          style={{ top: `calc(${(cut / ROWS) * 100}% + 8px)` }}
        >
          <span className="h-px flex-1 border-t border-dashed border-primary" />
          <span className="mx-1 flex h-6 w-6 items-center justify-center rounded-full bg-primary text-primary-fg">
            <Scissors size={13} strokeWidth={2} />
          </span>
          <span className="h-px w-4 border-t border-dashed border-primary" />
        </div>
      </div>

      <p className="mt-4 text-center text-sm font-semibold">{messages[message]}</p>
      <p className="mt-1 text-center text-xs text-muted">This usually takes a few seconds.</p>
    </div>
  );
}
