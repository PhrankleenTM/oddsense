"use client";

import { Scissors } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

export function AnalyseButton({ slipId }: { slipId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [snip, setSnip] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setSnip((s) => !s), 260);
    return () => {
      clearInterval(timer);
      setSnip(false);
    };
  }, [busy]);

  async function run() {
    const startedAt = Date.now();
    setBusy(true);
    setError(null);
    let analysisId: string | null = null;

    try {
      const res = await fetch(`/api/v1/slips/${slipId}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unanalysablePolicy: "exclude" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not analyse this slip.");
        return;
      }
      analysisId = json.data.analysisId;
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 1200) await new Promise((resolve) => setTimeout(resolve, 1200 - elapsed));
      setBusy(false);
      if (analysisId) {
        router.push(`/app/analyses/${analysisId}`);
        router.refresh();
      }
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        aria-live="polite"
        className="flex h-11 min-w-[132px] items-center justify-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-70"
      >
        <Scissors
          size={16}
          strokeWidth={1.75}
          aria-hidden
          className="origin-center"
          style={{
            transform: snip ? "rotate(-18deg) scale(0.95)" : "rotate(12deg) scale(1.05)",
            transition: "transform 240ms ease-in-out",
          }}
        />
        {busy ? "Analysing" : "Analyse"}
      </button>
      {error && <p role="alert" className="max-w-[220px] text-right text-xs text-cut">{error}</p>}
    </div>
  );
}
