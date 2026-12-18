import { users } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { randomUUID } from "node:crypto";
import { getDb } from "./db";
import { clientIp, createGuestSession, getGuestSession, hashIp, signedCookieValue } from "./guest";
import { getSession } from "./session";

export type Actor = {
  kind: "user" | "guest";
  userId?: string;
  guestId?: string;
  ageConfirmed: boolean;
  cookieToSet?: string;
};

export async function resolveActor(request: Request): Promise<Actor> {
  const session = await getSession();
  if (session) {
    const [profile] = await getDb().select().from(users).where(eq(users.id, session.user.id)).limit(1);
    return {
      kind: "user",
      userId: session.user.id,
      ageConfirmed: Boolean(profile?.age_confirmed_at),
    };
  }

  let guest = await getGuestSession();
  let cookieToSet: string | undefined;

  if (!guest) {
    const id = randomUUID();
    guest = await createGuestSession(id, hashIp(clientIp(request.headers)));
    cookieToSet = signedCookieValue(id);
  }

  return {
    kind: "guest",
    guestId: guest.id,
    ageConfirmed: Boolean(guest.age_confirmed_at),
    cookieToSet,
  };
}
