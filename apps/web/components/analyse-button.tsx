"use client";

import { AnalysingSlip } from "./analysing-slip";
import { Scissors } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function AnalyseButton({ slipId }: { slipId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run() {
    const startedAt = Date.now();
    setBusy(true);
    setError(null);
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
      router.push(`/app/analyses/${json.data.analysisId}`);
      router.refresh();
    } finally {
      const elapsed = Date.now() - startedAt;
      if (elapsed < 1500) await new Promise((resolve) => setTimeout(resolve, 1500 - elapsed));
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={() => void run()}
        disabled={busy}
        className="flex h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60"
      >
        <Scissors size={16} strokeWidth={1.75} aria-hidden />
        {busy ? "Analysing" : "Analyse"}
      </button>
      {error && <p role="alert" className="max-w-[220px] text-right text-xs text-cut">{error}</p>}
      {busy && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-bg/80 p-4 backdrop-blur-sm">
          <AnalysingSlip />
        </div>
      )}
    </div>
  );
}
