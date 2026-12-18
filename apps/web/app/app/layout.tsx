import { users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/logo-mark";
import { SignOutButton } from "@/components/sign-out-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");

  const [profile] = await getDb().select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!profile) redirect("/login");
  if (!profile.age_confirmed_at) redirect("/age-gate");
  if (profile.suspended_at) redirect("/suspended");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[720px] flex-col px-4 sm:px-6">
      <header className="flex items-center justify-between border-b border-line py-4">
        <a href="/app" className="flex items-center gap-2" aria-label="Oddsense app home">
          <LogoMark size={26} />
          <span className="font-display text-lg font-bold lowercase tracking-tight">oddsense</span>
        </a>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <SignOutButton />
        </div>
      </header>
      <div className="flex-1 py-6">{children}</div>
    </main>
  );
}
