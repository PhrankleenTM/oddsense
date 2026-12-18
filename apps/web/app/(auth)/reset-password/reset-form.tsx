"use client";

import { authClient } from "@/lib/auth-client";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

export function ResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const result = await authClient.resetPassword({ newPassword: password, token });
    setBusy(false);
    if (result.error) {
      setError(result.error.message ?? "Could not reset the password.");
      return;
    }
    router.push("/login");
  }

  return (
    <form onSubmit={submit} className="w-full rounded-lg border border-line bg-surface p-6">
      <h1 className="font-display text-2xl font-bold">Choose a new password</h1>
      {!token && <p className="mt-2 text-sm text-cut">This link is missing its token. Request a new one.</p>}
      <label htmlFor="password" className="mt-5 block text-sm font-semibold">New password</label>
      <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password"
        className="mt-1 h-11 w-full rounded-sm border border-line bg-bg px-3 text-base" />
      {error && <p role="alert" className="mt-3 text-sm text-cut">{error}</p>}
      <button type="submit" disabled={!token || busy}
        className="mt-5 h-12 w-full rounded-sm bg-primary text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60">
        {busy ? "Saving" : "Save password"}
      </button>
    </form>
  );
}
