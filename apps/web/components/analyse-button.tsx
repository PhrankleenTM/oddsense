"use client";

import { Scissors } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

type Progress = { pct: number; message: string };

export function AnalyseButton({ slipId }: { slipId: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [snip, setSnip] = useState(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sourceRef = useRef<EventSource | null>(null);

  useEffect(() => {
    if (!busy) return;
    const timer = setInterval(() => setSnip((s) => !s), 260);
    return () => {
      clearInterval(timer);
      setSnip(false);
    };
  }, [busy]);

  useEffect(() => () => sourceRef.current?.close(), []);

  async function run() {
    setBusy(true);
    setError(null);
    setProgress({ pct: 3, message: "Starting" });

    try {
      const res = await fetch(`/api/v1/slips/${slipId}/analyze`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ unanalysablePolicy: "exclude" }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json?.error?.message ?? "Could not analyse this slip.");
        setBusy(false);
        setProgress(null);
        return;
      }

      const analysisId: string = json.data.analysisId;
      if (json.data.status === "complete") {
        router.push(`/app/analyses/${analysisId}`);
        router.refresh();
        return;
      }

      const source = new EventSource(json.data.streamUrl);
      sourceRef.current = source;

      source.addEventListener("progress", (event) => {
        const data = JSON.parse((event as MessageEvent).data);
        setProgress({ pct: data.pct, message: data.message });
      });

      source.addEventListener("complete", () => {
        source.close();
        sourceRef.current = null;
        router.push(`/app/analyses/${analysisId}`);
        router.refresh();
      });

      source.addEventListener("error", (event) => {
        const raw = (event as MessageEvent).data;
        if (!raw) return;
        try {
          const data = JSON.parse(raw);
          setError(data.message ?? "The analysis failed.");
        } catch {
          setError("The analysis failed.");
        }
        source.close();
        sourceRef.current = null;
        setBusy(false);
        setProgress(null);
      });
    } catch {
      setError("Network problem. Try again.");
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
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

      {busy && progress && (
        <div className="w-60 rounded-md border border-line bg-surface p-3" role="status" aria-live="polite">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500"
              style={{ width: `${Math.max(3, Math.min(100, progress.pct))}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="truncate text-xs text-muted">{progress.message}</p>
            <p className="font-mono text-[10px] text-muted">{progress.pct}%</p>
          </div>
        </div>
      )}

      {error && <p role="alert" className="max-w-[240px] text-right text-xs text-cut">{error}</p>}
    </div>
  );
}
