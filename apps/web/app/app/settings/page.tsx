import { plans, users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import Link from "next/link";
import { ChangePassword } from "@/components/change-password";
import { ResponsibleTools } from "@/components/responsible-tools";
import { getDb } from "@/lib/db";
import { requireSession } from "@/lib/session";

export default async function SettingsPage() {
  const session = await requireSession();
  const db = getDb();
  const [profile] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  const planRows = await db.select().from(plans);

  return (
    <div className="space-y-6">
      <h1 className="font-display text-3xl font-bold tracking-tight">Settings</h1>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Profile</h2>
        <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
          <div>
            <dt className="text-muted">Name</dt>
            <dd className="mt-0.5 font-medium">{profile?.name}</dd>
          </div>
          <div>
            <dt className="text-muted">Email</dt>
            <dd className="mt-0.5 truncate font-medium">{profile?.email}</dd>
          </div>
          <div>
            <dt className="text-muted">Timezone</dt>
            <dd className="mt-0.5 font-medium">{profile?.tz}</dd>
          </div>
          <div>
            <dt className="text-muted">Age confirmed</dt>
            <dd className="mt-0.5 font-medium">{profile?.age_confirmed_at ? "Yes" : "No"}</dd>
          </div>
        </dl>
      </section>

      <section className="rounded-lg border border-line bg-surface p-5">
        <h2 className="font-display text-lg font-semibold">Plans</h2>
        <ul className="mt-3 divide-y divide-line">
          {planRows.map((p) => (
            <li key={p.code} className="flex items-center justify-between py-2.5 text-sm">
              <span className="font-medium">{p.name}</span>
              <span className="font-mono tabular text-muted">
                {p.price_kobo === 0 ? "Free" : `NGN ${(p.price_kobo / 100).toLocaleString()}`}
              </span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted">Checkout lands in M8.</p>
      </section>

      <ChangePassword />

      <ResponsibleTools
        dailyLimit={profile?.daily_analysis_limit ?? null}
        cooloffUntil={profile?.cooloff_until?.toISOString() ?? null}
      />

      <Link href="/app" className="inline-block text-sm font-semibold text-link">Back to app</Link>
    </div>
  );
}
