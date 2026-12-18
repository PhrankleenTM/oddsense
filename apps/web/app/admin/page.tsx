import { users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

export default async function AdminHomePage() {
  const session = await getSession();
  if (!session) notFound();
  const [profile] = await getDb().select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (profile?.role !== "admin") notFound();

  return (
    <main className="mx-auto w-full max-w-[1120px] px-4 py-8 sm:px-6">
      <h1 className="font-display text-3xl font-bold tracking-tight">Admin</h1>
      <p className="mt-1 text-sm text-muted">
        Signed in as {profile.email}. The dashboard screens land in M10.
      </p>
    </main>
  );
}
