"use client";

import { authClient } from "@/lib/auth-client";
import { useState } from "react";

export function ChangePassword() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    if (next !== confirm) {
      setIsError(true);
      setMessage("The new passwords do not match.");
      return;
    }
    setBusy(true);
    const res = await authClient.changePassword({ currentPassword: current, newPassword: next, revokeOtherSessions: true });
    setBusy(false);
    if (res.error) {
      setIsError(true);
      setMessage(res.error.message ?? "Could not change the password.");
      return;
    }
    setIsError(false);
    setMessage("Password changed. Other sessions were signed out.");
    setCurrent("");
    setNext("");
    setConfirm("");
  }

  return (
    <section className="rounded-lg border border-line bg-surface p-5">
      <h2 className="font-display text-lg font-semibold">Password</h2>
      <p className="mt-1 text-xs text-muted">
        If you signed up with Google only, use "Forgot password" on the login page to set one.
      </p>
      <form onSubmit={submit} className="mt-4 space-y-3">
        <div>
          <label htmlFor="current-password" className="block text-sm font-semibold">Current password</label>
          <input id="current-password" type="password" value={current} onChange={(e) => setCurrent(e.target.value)} required autoComplete="current-password"
            className="mt-1 h-10 w-full rounded-sm border border-line bg-bg px-3 text-sm" />
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="new-password" className="block text-sm font-semibold">New password</label>
            <input id="new-password" type="password" value={next} onChange={(e) => setNext(e.target.value)} required minLength={8} autoComplete="new-password"
              className="mt-1 h-10 w-full rounded-sm border border-line bg-bg px-3 text-sm" />
          </div>
          <div>
            <label htmlFor="confirm-password" className="block text-sm font-semibold">Confirm new password</label>
            <input id="confirm-password" type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required minLength={8} autoComplete="new-password"
              className="mt-1 h-10 w-full rounded-sm border border-line bg-bg px-3 text-sm" />
          </div>
        </div>
        {message && <p role="status" className={isError ? "text-xs text-cut" : "text-xs text-keep"}>{message}</p>}
        <button type="submit" disabled={busy}
          className="h-10 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-fg disabled:opacity-60">
          {busy ? "Saving" : "Change password"}
        </button>
      </form>
    </section>
  );
}
