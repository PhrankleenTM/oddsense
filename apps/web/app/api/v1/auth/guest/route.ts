import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { clientIp, createGuestSession, GUEST_COOKIE, hashIp, signedCookieValue } from "@/lib/guest";

export async function POST(request: Request) {
  const ip = clientIp(request.headers);
  const cookieId = randomUUID();
  await createGuestSession(cookieId, hashIp(ip));

  const response = NextResponse.json({ data: { guestId: cookieId }, meta: { requestId: crypto.randomUUID() } });
  response.cookies.set(GUEST_COOKIE, signedCookieValue(cookieId), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
  return response;
}
