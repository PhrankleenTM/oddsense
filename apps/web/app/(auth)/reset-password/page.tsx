import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "./reset-form";

export const metadata: Metadata = { title: "Reset password - Oddsense" };

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="h-64 w-full animate-pulse rounded-lg border border-line bg-surface" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
