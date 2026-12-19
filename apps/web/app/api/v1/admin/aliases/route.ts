export const dynamic = "force-dynamic";

import { teamAliases, teams } from "@oddsense/db";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/admin";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return fail("FORBIDDEN", "Admins only.", 403);

  const rows = await getDb()
    .select({
      id: teamAliases.id,
      alias: teamAliases.alias,
      normalised: teamAliases.normalised_alias,
      source: teamAliases.source,
      status: teamAliases.status,
      team: teams.name,
      createdAt: teamAliases.created_at,
    })
    .from(teamAliases)
    .innerJoin(teams, eq(teams.id, teamAliases.team_id))
    .orderBy(desc(teamAliases.created_at))
    .limit(100);

  return ok(rows.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() })));
}

const patchSchema = z.object({ id: z.string().uuid(), status: z.enum(["approved", "rejected"]) });

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return fail("FORBIDDEN", "Admins only.", 403);

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the body.", 400);

  const [after] = await getDb()
    .update(teamAliases)
    .set({ status: parsed.data.status, reviewed_by: admin.profile.id })
    .where(eq(teamAliases.id, parsed.data.id))
    .returning();
  if (!after) return fail("NOT_FOUND", "Alias not found.", 404);

  await audit(admin.profile.id, `alias.${parsed.data.status}`, "team_alias", parsed.data.id);
  return ok({ id: after.id, status: after.status });
}
