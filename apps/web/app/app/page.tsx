import { plans, subscriptions, usageLedger, users } from "@oddsense/db";
import { and, eq, inArray, sql } from "drizzle-orm";
import { ChartLine, GitMerge, History, PenLine, Percent, Scissors, Settings } from "lucide-react";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

const shortcuts = [
  { href: "/app/history", label: "History", icon: History },
  { href: "/app/tracker", label: "Tracker", icon: ChartLine },
  { href: "/app/stats", label: "Stats", icon: Percent },
  { href: "/app/manual", label: "Build slip", icon: PenLine },
  { href: "/app/merge", label: "Merge slips", icon: GitMerge },
  { href: "/app/settings", label: "Settings", icon: Settings },
];

export default async function AppHomePage() {
  const session = await requireSession();
  const db = getDb();
  const [profile] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);

  const [sub] = await db
    .select({ plan: plans })
    .from(subscriptions)
    .innerJoin(plans, eq(plans.code, subscriptions.plan_code))
    .where(and(eq(subscriptions.user_id, session.user.id), inArray(subscriptions.status, ["active", "past_due"])))
    .limit(1);

  const [used] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(usageLedger)
    .where(and(eq(usageLedger.user_id, session.user.id), eq(usageLedger.action, "ANALYSIS")));

  const plan = sub?.plan ?? (await db.select().from(plans).where(eq(plans.code, "free")).limit(1))[0];
  const entitlements = (plan?.entitlements ?? {}) as Record<string, unknown>;
  const limit = typeof entitlements.analysesPerDay === "number" ? entitlements.analysesPerDay : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold tracking-tight">
          Hi{profile?.name ? `, ${profile.name.split(" ")[0]}` : ""}
        </h1>
        <p className="mt-1 text-sm text-muted">Your slip workbench. Import lands in the next milestone.</p>
      </div>

      <section className="rounded-lg border border-line bg-surface p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">This account</h2>
          <span className="rounded-full border border-line px-2.5 py-1 text-xs font-semibold uppercase tracking-[0.04em] text-muted">
            {plan?.name ?? "Free"}
          </span>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-muted">Email</dt>
            <dd className="mt-0.5 truncate font-medium">{profile?.email}</dd>
          </div>
          <div>
            <dt className="text-muted">Role</dt>
            <dd className="mt-0.5 font-medium capitalize">{profile?.role}</dd>
          </div>
          <div>
            <dt className="text-muted">Analyses used</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular">{used?.n ?? 0}</dd>
          </div>
          <div>
            <dt className="text-muted">Daily limit</dt>
            <dd className="mt-0.5 font-mono font-semibold tabular">{limit}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Import a slip</h2>
        <p className="mt-1 text-sm text-muted">
          Bookmaker import is milestone M2. Until then the landing page shows the shell.
        </p>
        <Link href="/app/import" className="mt-4 inline-flex h-11 items-center gap-2 rounded-sm bg-primary px-4 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
          <Scissors size={16} strokeWidth={1.75} aria-hidden />
          Import a slip
        </Link>
      </section>

      <nav className="grid gap-3 sm:grid-cols-3" aria-label="App shortcuts">        {shortcuts.map((s) => (
          <Link key={s.href} href={s.href} className="flex items-center gap-3 rounded-lg border border-line bg-surface p-4 text-sm font-semibold transition-colors hover:border-primary/40">
            <s.icon size={18} strokeWidth={1.75} aria-hidden className="text-primary" />
            {s.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}
