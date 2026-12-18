"use client";

import { signOut } from "@/lib/auth-client";
import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await signOut();
        router.push("/");
        router.refresh();
      }}
      className="flex h-10 items-center gap-1.5 rounded-sm border border-line px-3 text-sm font-semibold text-muted transition-colors hover:text-text"
    >
      <LogOut size={15} strokeWidth={1.75} aria-hidden />
      Sign out
    </button>
  );
}
