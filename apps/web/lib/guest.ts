import { guestSessions } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDb } from "./db";
import { env } from "./env";

const COOKIE = "guest_id";
const secret = env.BETTER_AUTH_SECRET ?? "dev-only-secret";

export function hashIp(ip: string) {
  return createHash("sha256").update(`${ip}${env.IP_HASH_SALT ?? ""}`).digest("hex");
}

export function clientIp(headers: Headers) {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "0.0.0.0";
}

function sign(value: string) {
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function signedCookieValue(id: string) {
  return `${id}.${sign(id)}`;
}

function verify(raw: string): string | null {
  const dot = raw.lastIndexOf(".");
  if (dot < 1) return null;
  const id = raw.slice(0, dot);
  const given = Buffer.from(raw.slice(dot + 1));
  const expected = Buffer.from(sign(id));
  if (given.length !== expected.length) return null;
  return timingSafeEqual(given, expected) ? id : null;
}

export async function getGuestSession() {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const id = verify(raw);
  if (!id) return null;
  const [row] = await getDb().select().from(guestSessions).where(eq(guestSessions.cookie_id, id)).limit(1);
  return row ?? null;
}

export async function createGuestSession(cookieId: string, ipHash: string) {
  const db = getDb();
  const [existing] = await db.select().from(guestSessions).where(eq(guestSessions.cookie_id, cookieId)).limit(1);
  if (existing) return existing;
  const [row] = await db.insert(guestSessions).values({ cookie_id: cookieId, ip_hash: ipHash }).returning();
  if (!row) throw new Error("Could not create guest session");
  return row;
}

export const GUEST_COOKIE = COOKIE;
