"use client";

import { GoogleIcon } from "@/components/google-icon";
import { PasswordInput } from "@/components/password-input";

import { signIn } from "@/lib/auth-client";import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const result = await signIn.email({ email, password });
    setBusy(false);
    if (result.error) {
      setError(result.error.message ?? "Could not sign in.");
      return;
    }
    router.push("/app");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="w-full rounded-lg border border-line bg-surface p-6">
      <h1 className="font-display text-2xl font-bold">Welcome back</h1>
      <p className="mt-1 text-sm text-muted">Sign in to your slips and cuts.</p>

      <label htmlFor="email" className="mt-5 block text-sm font-semibold">Email</label>
      <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
        className="mt-1 h-11 w-full rounded-sm border border-line bg-bg px-3 text-base" />

      <label htmlFor="password" className="mt-4 block text-sm font-semibold">Password</label>
      <div className="mt-1">
        <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
      </div>

      {error && <p role="alert" className="mt-3 text-sm text-cut">{error}</p>}

      <button type="submit" disabled={busy}
        className="mt-5 h-12 w-full rounded-sm bg-primary text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60">
        {busy ? "Signing in" : "Sign in"}
      </button>

      {process.env.NEXT_PUBLIC_GOOGLE_ENABLED === "true" && (
        <button type="button" onClick={() => signIn.social({ provider: "google", callbackURL: "/app" })}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-sm border border-line text-sm font-semibold text-muted transition-colors hover:text-text">
          <GoogleIcon />
          Continue with Google
        </button>
      )}

      <div className="mt-4 flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="text-muted hover:text-text">Forgot password?</Link>
        <Link href="/signup" className="font-semibold text-link">Create account</Link>
      </div>
    </form>
  );
}
