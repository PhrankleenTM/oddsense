import type { Metadata } from "next";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Sign up - Oddsense" };

export default function SignupPage() {
  return <SignupForm />;
}
