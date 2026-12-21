export const dynamic = "force-dynamic";

import { featureFlags, leagues, modelVersions } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/admin";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";

const bodySchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("league"), id: z.string().uuid(), enabled: z.boolean().optional(), analysisMode: z.enum(["full", "market_only", "disabled"]).optional() }),
  z.object({ type: z.literal("flag"), key: z.string(), enabled: z.boolean() }),
  z.object({ type: z.literal("model"), version: z.string() }),
]);

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return fail("FORBIDDEN", "Admins only.", 403);

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the body.", 400);

  const db = getDb();
  const data = parsed.data;

  if (data.type === "league") {
    const [after] = await db
      .update(leagues)
      .set({ enabled: data.enabled, analysis_mode: data.analysisMode })
      .where(eq(leagues.id, data.id))
      .returning();
    if (!after) return fail("NOT_FOUND", "League not found.", 404);
    await audit(admin.profile.id, "league.update", "league", data.id, undefined, { enabled: after.enabled, analysisMode: after.analysis_mode });
    return ok({ id: after.id, enabled: after.enabled, analysisMode: after.analysis_mode });
  }

  if (data.type === "flag") {
    const [after] = await db
      .update(featureFlags)
      .set({ enabled: data.enabled })
      .where(eq(featureFlags.key, data.key))
      .returning();
    if (!after) return fail("NOT_FOUND", "Flag not found.", 404);
    await audit(admin.profile.id, "flag.update", "feature_flag", data.key, undefined, { enabled: after.enabled });
    return ok({ key: after.key, enabled: after.enabled });
  }

  await db.update(modelVersions).set({ is_active: false }).where(eq(modelVersions.is_active, true));
  const [after] = await db.update(modelVersions).set({ is_active: true }).where(eq(modelVersions.version, data.version)).returning();
  if (!after) return fail("NOT_FOUND", "Model version not found.", 404);
  await audit(admin.profile.id, "model.activate", "model_version", data.version);
  return ok({ version: after.version, active: after.is_active });
}
