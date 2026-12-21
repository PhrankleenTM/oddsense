"use client";

import { ArrowRightLeft } from "lucide-react";
import { useEffect, useState } from "react";

export function MergingTicket() {
  const [merged, setMerged] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setMerged((m) => !m), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div role="status" aria-live="polite" className="rounded-lg border border-line bg-surface p-5">
      <div className="relative mx-auto flex h-[96px] w-full max-w-[320px] items-center justify-center">
        <div
          className="absolute left-0 top-1/2 flex h-[72px] w-[47%] -translate-y-1/2 flex-col justify-center gap-2 rounded-l-md border border-line bg-bg px-3 transition-transform duration-700 ease-in-out"
          style={{ transform: merged ? "translateX(10%)" : "translateX(-4%)" }}
        >
          <span className="h-1.5 w-16 rounded-full bg-line" />
          <span className="h-1.5 w-10 rounded-full bg-line/70" />
        </div>

        <div
          className="absolute right-0 top-1/2 flex h-[72px] w-[47%] -translate-y-1/2 flex-col items-end justify-center gap-2 rounded-r-md border border-line bg-bg px-3 transition-transform duration-700 ease-in-out"
          style={{ transform: merged ? "translateX(-10%)" : "translateX(4%)" }}
        >
          <span className="h-1.5 w-12 rounded-full bg-line" />
          <span className="h-1.5 w-16 rounded-full bg-line/70" />
        </div>

        <span
          aria-hidden
          className="relative z-10 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-fg transition-opacity duration-500"
          style={{ opacity: merged ? 1 : 0.25 }}
        >
          <ArrowRightLeft size={14} strokeWidth={2} />
        </span>
      </div>

      <p className="mt-3 text-center text-sm font-semibold">{merged ? "Building your new code" : "Carrying your legs across"}</p>
      <p className="mt-1 text-center text-xs text-muted">This usually takes a few seconds.</p>
    </div>
  );
}

