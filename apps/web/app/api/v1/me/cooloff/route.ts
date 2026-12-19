import { users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

const bodySchema = z.object({ hours: z.union([z.literal(24), z.literal(72), z.literal(168)]) });

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Pick 24, 72 or 168 hours.", 400);

  const db = getDb();
  const [profile] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
  if (!profile) return fail("NOT_FOUND", "User not found.", 404);

  const proposed = new Date(Date.now() + parsed.data.hours * 60 * 60 * 1000);
  const until = profile.cooloff_until && profile.cooloff_until > proposed ? profile.cooloff_until : proposed;

  await db.update(users).set({ cooloff_until: until, updatedAt: new Date() }).where(eq(users.id, session.user.id));

  return ok({ cooloffUntil: until.toISOString() });
}
