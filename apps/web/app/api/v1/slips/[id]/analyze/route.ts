export const dynamic = "force-dynamic";

import { analyses, guestSessions, plans, slips, subscriptions, usageLedger, users } from "@oddsense/db";
import { and, count, desc, eq, gte, inArray } from "drizzle-orm";
import { after } from "next/server";
import { z } from "zod";
import { runAnalysis } from "@/lib/analysis";
import { fail, ok } from "@/lib/api";
import { getDb } from "@/lib/db";
import { getGuestSession } from "@/lib/guest";
import { quotasEnforced } from "@/lib/flags";
import { getSession } from "@/lib/session";

const MODEL_VERSION = "dc-2026.12.0";
const bodySchema = z.object({ unanalysablePolicy: z.enum(["exclude", "keep", "neutral"]).default("exclude") });

function lagosDay(): string {
  return new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const db = getDb();
  const session = await getSession();
  const guest = session ? null : await getGuestSession();

  if (!session && !guest) return fail("UNAUTHENTICATED", "Start a guest session first.", 401);

  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Check the options.", 400);

  const [slip] = await db.select().from(slips).where(eq(slips.id, id)).limit(1);
  if (!slip) return fail("NOT_FOUND", "Slip not found.", 404);

  const ownerId = session?.user.id;
  if (ownerId ? slip.user_id !== ownerId : slip.guest_session_id !== guest?.id) {
    return fail("NOT_FOUND", "Slip not found.", 404);
  }

  if (session) {
    const [profile] = await db.select().from(users).where(eq(users.id, session.user.id)).limit(1);
    if (!profile?.age_confirmed_at) return fail("AGE_NOT_CONFIRMED", "Confirm you are 18 or older first.", 403);
    if (profile.cooloff_until && profile.cooloff_until > new Date()) return fail("COOLING_OFF", "You are in a cool off period.", 403);
  } else if (!guest?.age_confirmed_at) {
    return fail("AGE_NOT_CONFIRMED", "Confirm you are 18 or older first.", 403);
  }

  const recent = await db
    .select()
    .from(analyses)
    .where(and(eq(analyses.slip_id, id), eq(analyses.status, "complete"), gte(analyses.completed_at, new Date(Date.now() - 30 * 60 * 1000))))
    .orderBy(desc(analyses.created_at))
    .limit(1);
  if (recent[0]) return ok({ analysisId: recent[0].id, status: "complete", reused: true });

  if (session && quotasEnforced) {
    const [sub] = await db
      .select({ plan: plans })
      .from(subscriptions)
      .innerJoin(plans, eq(plans.code, subscriptions.plan_code))
      .where(and(eq(subscriptions.user_id, session.user.id), inArray(subscriptions.status, ["active", "past_due"])))
      .limit(1);
    const plan = sub?.plan ?? (await db.select().from(plans).where(eq(plans.code, "free")).limit(1))[0];
    const entitlements = (plan?.entitlements ?? {}) as Record<string, unknown>;
    const limit = typeof entitlements.analysesPerDay === "number" ? entitlements.analysesPerDay : 2;
    const [used] = await db
      .select({ n: count() })
      .from(usageLedger)
      .where(and(eq(usageLedger.user_id, session.user.id), eq(usageLedger.action, "ANALYSIS"), eq(usageLedger.day_lagos, lagosDay())));
    if ((used?.n ?? 0) >= limit) {
      return fail("QUOTA_EXCEEDED", "You have used today's analyses. They reset at midnight.", 402, { used: used?.n ?? 0, limit });
    }
  } else if (guest && quotasEnforced && guest.analyses_used >= 1) {
    return fail("QUOTA_EXCEEDED", "Guests get one free analysis. Create an account to keep going.", 402, { used: guest.analyses_used, limit: 1 });
  }

  const [analysis] = await db
    .insert(analyses)
    .values({
      slip_id: id,
      user_id: session?.user.id ?? null,
      guest_session_id: session ? null : guest!.id,
      status: "queued",
      model_version: MODEL_VERSION,
    })
    .returning();

  await db.insert(usageLedger).values({
    user_id: session?.user.id ?? null,
    guest_session_id: session ? null : guest!.id,
    action: "ANALYSIS",
    analysis_id: analysis!.id,
    day_lagos: lagosDay(),
  });

  if (!session && guest) {
    await db.update(guestSessions).set({ analyses_used: guest.analyses_used + 1 }).where(eq(guestSessions.id, guest.id));
  }

  after(async () => {
    try {
      await runAnalysis(analysis!.id);
    } catch (error) {
      await getDb()
        .update(analyses)
        .set({ status: "failed", error_code: "ANALYSIS_FAILED", error_message: (error as Error).message })
        .where(eq(analyses.id, analysis!.id));
    }
  });

  return ok(
    {
      analysisId: analysis!.id,
      status: "queued",
      streamUrl: `/api/v1/analyses/${analysis!.id}/stream`,
    },
    { status: 202 },
  );
}
