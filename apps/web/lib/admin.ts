import { auditLog, users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { getDb } from "./db";
import { getSession } from "./session";

export async function requireAdmin() {
  const session = await getSession();
  if (!session) return null;
  const [profile] = await getDb().select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (profile?.role !== "admin") return null;
  return { session, profile };
}

export async function audit(
  actorId: string,
  action: string,
  targetType?: string,
  targetId?: string,
  before?: unknown,
  after?: unknown,
) {
  await getDb().insert(auditLog).values({
    actor_id: actorId,
    action,
    target_type: targetType,
    target_id: targetId,
    before: before ?? null,
    after: after ?? null,
  });
}
