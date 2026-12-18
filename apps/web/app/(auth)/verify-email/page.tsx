import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Verify email - Oddsense" };

export default function VerifyEmailPage() {
  return (
    <div className="w-full rounded-lg border border-line bg-surface p-6">
      <h1 className="font-display text-2xl font-bold">Verify your email</h1>
      <p className="mt-2 text-sm leading-relaxed text-muted">
        We sent you a link. Open it on this device to activate your account, then sign in.
        Check spam if it is not there.
      </p>
      <Link href="/login" className="mt-5 block text-sm font-semibold text-link">Back to sign in</Link>
    </div>
  );
}
