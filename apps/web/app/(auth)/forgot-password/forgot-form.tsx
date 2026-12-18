"use client";

import { authClient } from "@/lib/auth-client";
import Link from "next/link";
import { useState } from "react";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const result = await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" });
    if (result.error) {
      setError(result.error.message ?? "Could not send the reset email.");
      return;
    }
    setSent(true);
  }

  return (
    <form onSubmit={submit} className="w-full rounded-lg border border-line bg-surface p-6">
      <h1 className="font-display text-2xl font-bold">Reset your password</h1>
      {sent ? (
        <p className="mt-2 text-sm leading-relaxed text-muted">
          If that email has an account, a reset link is on its way.
        </p>
      ) : (
        <>
          <p className="mt-1 text-sm text-muted">We will email you a link to choose a new password.</p>
          <label htmlFor="email" className="mt-5 block text-sm font-semibold">Email</label>
          <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
            className="mt-1 h-11 w-full rounded-sm border border-line bg-bg px-3 text-base" />
          {error && <p role="alert" className="mt-3 text-sm text-cut">{error}</p>}
          <button type="submit"
            className="mt-5 h-12 w-full rounded-sm bg-primary text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover">
            Send reset link
          </button>
        </>
      )}
      <Link href="/login" className="mt-4 block text-center text-sm font-semibold text-link">Back to sign in</Link>
    </form>
  );
}
