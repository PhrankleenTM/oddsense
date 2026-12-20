"use client";

import { GoogleIcon } from "@/components/google-icon";
import { PasswordInput } from "@/components/password-input";

import { signIn, signUp } from "@/lib/auth-client";
import Link from "next/link";
import { useState } from "react";

export function SignupForm() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [age, setAge] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!age) {
      setError("You must confirm you are 18 or older.");
      return;
    }
    setBusy(true);
    const result = await signUp.email({ name, email, password, callbackURL: "/app" });
    setBusy(false);
    if (result.error) {
      setError(result.error.message ?? "Could not create the account.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="w-full rounded-lg border border-line bg-surface p-6">
        <h1 className="font-display text-2xl font-bold">Check your email</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          We sent a verification link to <span className="font-semibold text-text">{email}</span>. Open it to
          activate your account, then sign in.
        </p>
        <Link href="/login" className="mt-5 block text-sm font-semibold text-link">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="w-full rounded-lg border border-line bg-surface p-6">
      <h1 className="font-display text-2xl font-bold">Create your account</h1>
      <p className="mt-1 text-sm text-muted">See the real chance before you stake.</p>

      <label htmlFor="name" className="mt-5 block text-sm font-semibold">Name</label>
      <input id="name" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name"
        className="mt-1 h-11 w-full rounded-sm border border-line bg-bg px-3 text-base" />

      <label htmlFor="email" className="mt-4 block text-sm font-semibold">Email</label>
      <input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email"
        className="mt-1 h-11 w-full rounded-sm border border-line bg-bg px-3 text-base" />

      <label htmlFor="password" className="mt-4 block text-sm font-semibold">Password</label>
      <div className="mt-1">
        <PasswordInput id="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={8} autoComplete="new-password" />
      </div>
      <p className="mt-1 text-xs text-muted">At least 8 characters.</p>

      <label className="mt-4 flex items-start gap-2 text-sm">
        <input type="checkbox" checked={age} onChange={(e) => setAge(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[var(--primary)]" />
        <span>I confirm I am 18 years or older.</span>
      </label>

      {error && <p role="alert" className="mt-3 text-sm text-cut">{error}</p>}

      <button type="submit" disabled={busy}
        className="mt-5 h-12 w-full rounded-sm bg-primary text-sm font-semibold text-primary-fg transition-colors hover:bg-primary-hover disabled:opacity-60">
        {busy ? "Creating account" : "Create account"}
      </button>

      {process.env.NEXT_PUBLIC_GOOGLE_ENABLED === "true" && (
        <button type="button" onClick={() => signIn.social({ provider: "google", callbackURL: "/app" })}
          className="mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-sm border border-line text-sm font-semibold text-muted transition-colors hover:text-text">
          <GoogleIcon />
          Continue with Google
        </button>
      )}

      <p className="mt-4 text-center text-sm text-muted">
        Already have one?{" "}
        <Link href="/login" className="font-semibold text-link">Sign in</Link>
      </p>
    </form>
  );
}
