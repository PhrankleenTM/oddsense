export const dynamic = "force-dynamic";

import { guestSessions, users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/lib/db";
import { getGuestSession } from "@/lib/guest";
import { getSession } from "@/lib/session";

const bodySchema = z.object({ confirmed: z.literal(true) });

export async function POST(request: Request) {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: { code: "VALIDATION_ERROR", message: "Send { confirmed: true }.", details: {} }, meta: { requestId: crypto.randomUUID() } },
      { status: 400 },
    );
  }

  const session = await getSession();
  if (session) {
    await getDb()
      .update(users)
      .set({ age_confirmed_at: new Date() })
      .where(eq(users.id, session.user.id));
    return new NextResponse(null, { status: 204 });
  }

  const guest = await getGuestSession();
  if (guest) {
    await getDb()
      .update(guestSessions)
      .set({ age_confirmed_at: new Date() })
      .where(eq(guestSessions.id, guest.id));
    return new NextResponse(null, { status: 204 });
  }

  return NextResponse.json(
    { error: { code: "UNAUTHENTICATED", message: "Sign in or start a guest session first.", details: {} }, meta: { requestId: crypto.randomUUID() } },
    { status: 401 },
  );
}
