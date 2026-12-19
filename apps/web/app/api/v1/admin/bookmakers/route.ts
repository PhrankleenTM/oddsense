export const dynamic = "force-dynamic";

import { bookmakerHealth } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/admin";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";

export async function GET() {
  const admin = await requireAdmin();
  if (!admin) return fail("FORBIDDEN", "Admins only.", 403);
  const rows = await getDb().select().from(bookmakerHealth);
  return ok(rows.map((b) => ({ ...b, lastSuccessAt: b.last_success_at?.toISOString() ?? null, lastErrorAt: b.last_error_at?.toISOString() ?? null })));
}

const patchSchema = z.object({
  bookmaker: z.enum(["sportybet", "bet9ja", "betking"]),
  enabled: z.boolean().optional(),
  resetCircuit: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  const admin = await requireAdmin();
  if (!admin) return fail("FORBIDDEN", "Admins only.", 403);

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the body.", 400);

  const [after] = await getDb()
    .update(bookmakerHealth)
    .set({
      enabled: parsed.data.enabled,
      circuit_state: parsed.data.resetCircuit ? "closed" : undefined,
    })
    .where(eq(bookmakerHealth.bookmaker, parsed.data.bookmaker))
    .returning();
  if (!after) return fail("NOT_FOUND", "Bookmaker not found.", 404);

  await audit(admin.profile.id, "bookmaker.update", "bookmaker", parsed.data.bookmaker, undefined, parsed.data);
  return ok({ bookmaker: after.bookmaker, enabled: after.enabled, circuitState: after.circuit_state });
}
