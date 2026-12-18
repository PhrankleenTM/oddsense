import { users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";
import { AgeGateForm } from "./age-gate-form";

export default async function AgeGatePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  const [profile] = await getDb().select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (profile?.age_confirmed_at) redirect("/app");

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[480px] items-center px-4">
      <AgeGateForm />
    </main>
  );
}
