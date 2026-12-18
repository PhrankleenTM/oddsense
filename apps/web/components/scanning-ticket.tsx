"use client";

import { useEffect, useState } from "react";

const messages = [
  "Reading your slip",
  "Matching the games",
  "Checking recent form",
  "Looking at head to head",
  "Doing the maths",
  "Cutting the nonsense",
];

export function ScanningTicket() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % messages.length), 1400);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="rounded-lg border border-line bg-surface p-5" role="status" aria-live="polite">
      <div className="relative mx-auto h-[150px] w-full max-w-[320px] overflow-hidden rounded-md border border-line bg-bg p-5">
        <span aria-hidden className="absolute -left-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-surface" />
        <span aria-hidden className="absolute -right-2.5 top-1/2 h-5 w-5 -translate-y-1/2 rounded-full bg-surface" />

        <div aria-hidden className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="h-2.5 w-24 rounded-full bg-line" />
            <span className="h-5 w-12 rounded-full bg-line/70" />
          </div>
          <div className="border-t border-dashed border-line" />
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center justify-between gap-3">
              <span className="h-2 rounded-full bg-line" style={{ width: `${68 - row * 12}%` }} />
              <span className="h-2 w-8 rounded-full bg-line/70" />
            </div>
          ))}
          <div className="border-t border-dashed border-line" />
          <div className="flex items-center justify-between">
            <span className="h-2 w-16 rounded-full bg-line" />
            <span className="h-4 w-20 rounded-full bg-accent/25" />
          </div>
        </div>

        <div className="scan-line absolute inset-x-0 top-0 h-0.5 bg-accent shadow-[0_0_14px_var(--accent)]" />
      </div>

      <p className="mt-4 text-center text-sm font-semibold">{messages[index]}</p>
      <p className="mt-1 text-center text-xs text-muted">This usually takes a few seconds.</p>
    </div>
  );
}
