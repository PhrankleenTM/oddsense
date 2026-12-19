export const dynamic = "force-dynamic";

import { plans, subscriptions, usageLedger, users } from "@oddsense/db";
import { and, count, eq, gte, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getSession } from "@/lib/session";

function lagosDay() {
  const now = new Date();
  const offsetMs = 60 * 60 * 1000;
  return new Date(now.getTime() + offsetMs).toISOString().slice(0, 10);
}

export async function GET() {  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHENTICATED", message: "Sign in first.", details: {} }, meta: { requestId: crypto.randomUUID() } },
      { status: 401 },
    );
  }

  const db = getDb();
  const [profile] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);

  const [sub] = await db
    .select({ subscription: subscriptions, plan: plans })
    .from(subscriptions)
    .innerJoin(plans, eq(plans.code, subscriptions.plan_code))
    .where(and(eq(subscriptions.user_id, session.user.id), inArray(subscriptions.status, ["active", "past_due"])))
    .limit(1);

  const [used] = await db
    .select({ n: count() })
    .from(usageLedger)
    .where(
      and(
        eq(usageLedger.user_id, session.user.id),
        eq(usageLedger.day_lagos, lagosDay()),
        gte(usageLedger.created_at, new Date(Date.now() - 24 * 60 * 60 * 1000)),
      ),
    );

  const plan = sub?.plan ?? (await db.select().from(plans).where(eq(plans.code, "free")).limit(1))[0] ?? null;
  const entitlements = (plan?.entitlements ?? {}) as Record<string, unknown>;
  const limit = typeof entitlements.analysesPerDay === "number" ? entitlements.analysesPerDay : 0;

  return NextResponse.json({
    data: {
      id: profile?.id,
      name: profile?.name,
      email: profile?.email,
      role: profile?.role,
      ageConfirmed: Boolean(profile?.age_confirmed_at),
      tz: profile?.tz,
      plan: plan ? { code: plan.code, name: plan.name, priceKobo: plan.price_kobo } : null,
      entitlements,
      usage: { used: used?.n ?? 0, limit, resetsAt: `${lagosDay()}T23:00:00.000Z` },
    },
    meta: { requestId: crypto.randomUUID() },
  });
}

const patchSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  dailyAnalysisLimit: z.number().int().positive().nullable().optional(),
});

export async function PATCH(request: Request) {
  const session = await getSession();
  if (!session) return fail("UNAUTHENTICATED", "Sign in first.", 401);

  const parsed = patchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the fields.", 400);

  const [after] = await getDb()
    .update(users)
    .set({
      name: parsed.data.name,
      daily_analysis_limit: parsed.data.dailyAnalysisLimit,
      updatedAt: new Date(),
    })
    .where(eq(users.id, session.user.id))
    .returning();

  return ok({ name: after!.name, dailyAnalysisLimit: after!.daily_analysis_limit });
}
