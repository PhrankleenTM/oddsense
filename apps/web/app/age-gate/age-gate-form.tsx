"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AgeGateForm() {
  const router = useRouter();
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!checked) return;
    setBusy(true);
    setError(null);
    const res = await fetch("/api/v1/auth/age-confirm", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confirmed: true }),
    });
    setBusy(false);
    if (!res.ok) {
      setError("Could not save that. Try again.");
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="w-full rounded-lg border border-line bg-surface p-6">
      <h1 className="font-display text-2xl font-bold">You must be 18 or older</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        Oddsense is an analytics tool for adults. It does not accept bets, and it never promises a win.
      </p>
      <label className="mt-5 flex items-start gap-2 text-sm">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
        <span>I confirm I am 18 years or older.</span>
      </label>
      {error && <p role="alert" className="mt-3 text-sm text-cut">{error}</p>}
      <button type="submit" disabled={!checked || busy}
        className="mt-5 h-12 w-full rounded-sm bg-primary text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60">
        {busy ? "Saving" : "Continue"}
      </button>
    </form>
  );
}
