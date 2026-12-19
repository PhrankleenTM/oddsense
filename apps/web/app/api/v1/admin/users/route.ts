export const dynamic = "force-dynamic";

import { users } from "@oddsense/db";
import { desc, eq, ilike, or } from "drizzle-orm";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/admin";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";

export async function GET(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return fail("FORBIDDEN", "Admins only.", 403);

  const q = new URL(request.url).searchParams.get("q")?.trim();
  const rows = await getDb()
    .select()
    .from(users)
    .where(q ? or(ilike(users.email, `%${q}%`), ilike(users.name, `%${q}%`)) : undefined)
    .orderBy(desc(users.createdAt))
    .limit(50);

  return ok(
    rows.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      suspended: Boolean(u.suspended_at),
      emailVerified: u.emailVerified,
      createdAt: u.createdAt.toISOString(),
    })),
  );
}

const patchSchema = z.object({
  userId: z.string().uuid(),
  suspended: z.boolean().optional(),
  role: z.enum(["user", "admin"]).optional(),
});

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return fail("FORBIDDEN", "Admins only.", 403);

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the body.", 400);

  const db = getDb();
  const [before] = await db.select().from(users).where(eq(users.id, parsed.data.userId)).limit(1);
  if (!before) return fail("NOT_FOUND", "User not found.", 404);

  const [after] = await db
    .update(users)
    .set({
      suspended_at: parsed.data.suspended === undefined ? undefined : parsed.data.suspended ? new Date() : null,
      role: parsed.data.role,
      updatedAt: new Date(),
    })
    .where(eq(users.id, parsed.data.userId))
    .returning();

  await audit(admin.profile.id, "user.update", "user", parsed.data.userId, { role: before.role, suspended: Boolean(before.suspended_at) }, parsed.data);
  return ok({ id: after!.id, role: after!.role, suspended: Boolean(after!.suspended_at) });
}
