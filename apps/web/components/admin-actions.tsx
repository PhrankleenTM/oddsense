"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function run(url: string, body: unknown) {
    setBusy(true);
    await fetch(url, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    setBusy(false);
    router.refresh();
  }

  return { busy, run };
}

export function UserActions({ id, suspended, role }: { id: string; suspended: boolean; role: string }) {
  const { busy, run } = useAction();
  return (
    <div className="flex gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={() => run("/api/v1/admin/users", { userId: id, suspended: !suspended })}
        className="rounded-sm border border-line px-2 py-1 text-xs font-semibold text-muted hover:text-text disabled:opacity-50"
      >
        {suspended ? "Unsuspend" : "Suspend"}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => run("/api/v1/admin/users", { userId: id, role: role === "admin" ? "user" : "admin" })}
        className="rounded-sm border border-line px-2 py-1 text-xs font-semibold text-muted hover:text-text disabled:opacity-50"
      >
        {role === "admin" ? "Make user" : "Make admin"}
      </button>
    </div>
  );
}

export function AliasActions({ id, status }: { id: string; status: string }) {
  const { busy, run } = useAction();
  if (status !== "pending") return <span className="text-xs capitalize text-muted">{status}</span>;
  return (
    <div className="flex gap-2">
      <button type="button" disabled={busy} onClick={() => run("/api/v1/admin/aliases", { id, status: "approved" })}
        className="rounded-sm border border-keep/40 bg-keep/10 px-2 py-1 text-xs font-semibold text-keep disabled:opacity-50">
        Approve
      </button>
      <button type="button" disabled={busy} onClick={() => run("/api/v1/admin/aliases", { id, status: "rejected" })}
        className="rounded-sm border border-line px-2 py-1 text-xs font-semibold text-muted disabled:opacity-50">
        Reject
      </button>
    </div>
  );
}

export function ActionButton({
  body,
  label,
  tone = "muted",
}: {
  body: unknown;
  label: string;
  tone?: "muted" | "keep" | "cut" | "primary";
}) {
  const { busy, run } = useAction();
  const tones: Record<string, string> = {
    muted: "border-line text-muted",
    keep: "border-keep/40 bg-keep/10 text-keep",
    cut: "border-cut/40 bg-cut/10 text-cut",
    primary: "border-primary bg-primary/10 text-primary",
  };
  return (
    <button
      type="button"
      disabled={busy}
      onClick={() => run("/api/v1/admin/operations", body)}
      className={`rounded-sm border px-2 py-1 text-xs font-semibold disabled:opacity-50 ${tones[tone]}`}
    >
      {label}
    </button>
  );
}

export function BookmakerToggle({ bookmaker, enabled, circuitState }: { bookmaker: string; enabled: boolean; circuitState: string }) {
  const { busy, run } = useAction();
  return (
    <div className="flex gap-2">
      <button type="button" disabled={busy} onClick={() => run("/api/v1/admin/bookmakers", { bookmaker, enabled: !enabled })}
        className="rounded-sm border border-line px-2 py-1 text-xs font-semibold text-muted hover:text-text disabled:opacity-50">
        {enabled ? "Disable" : "Enable"}
      </button>
      {circuitState !== "closed" && (
        <button type="button" disabled={busy} onClick={() => run("/api/v1/admin/bookmakers", { bookmaker, resetCircuit: true })}
          className="rounded-sm border border-maybe/40 px-2 py-1 text-xs font-semibold text-maybe disabled:opacity-50">
          Reset circuit
        </button>
      )}
    </div>
  );
}
