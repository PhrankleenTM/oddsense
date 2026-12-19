import { AdapterError, getAdapter, type NormalisedSlip } from "@oddsense/bookmakers";
import { BOOKMAKERS } from "@oddsense/shared";
import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveActor } from "@/lib/actor";
import { errorStatus, fail, ok } from "@/lib/api";
import { cacheGet, cacheSet } from "@/lib/cache";
import { GUEST_COOKIE } from "@/lib/guest";

const bodySchema = z.object({
  bookmaker: z.enum(BOOKMAKERS),
  code: z.string().trim().toUpperCase().min(4).max(20).regex(/^[A-Z0-9]+$/),
  targetBookmaker: z.enum(BOOKMAKERS),
});

export async function POST(request: Request) {
  const actor = await resolveActor(request);
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return fail("VALIDATION_ERROR", "Pick a bookmaker, a code and a target.", 400);

  if (!actor.ageConfirmed) return fail("AGE_NOT_CONFIRMED", "Confirm you are 18 or older first.", 403);

  const { bookmaker, code, targetBookmaker } = parsed.data;
  const cacheKey = `slip:${bookmaker}:${code}`;
  let slip = cacheGet<NormalisedSlip>(cacheKey);

  if (!slip) {
    try {
      slip = await getAdapter(bookmaker).fetchSlip(code);
      cacheSet(cacheKey, slip, 10 * 60 * 1000);
    } catch (error) {
      if (error instanceof AdapterError) return fail(error.code, error.message, errorStatus[error.code] ?? 503);
      return fail("UPSTREAM_UNAVAILABLE", "That bookmaker could not be reached.", 503);
    }
  }

  const source = getAdapter(bookmaker).displayName;
  const target = getAdapter(targetBookmaker).displayName;

  if (bookmaker === targetBookmaker) {
    const response = ok({
      sourceBookmaker: bookmaker,
      targetBookmaker,
      code,
      convertedCode: code,
      legCount: slip.legs.length,
      warnings: [] as string[],
      note: "Same bookmaker, so this is the original code.",
    });
    applyCookie(response, actor.cookieToSet);
    return response;
  }

  const warnings = slip.legs.map(
    (leg) => `${leg.homeTeam} vs ${leg.awayTeam} (${leg.marketLabelRaw}): could not be located at ${target}.`,
  );
  warnings.push(`Code conversion from ${source} to ${target} is not available yet. Phase B adds event search per bookmaker.`);

  const response = ok({
    sourceBookmaker: bookmaker,
    targetBookmaker,
    code,
    convertedCode: null,
    legCount: 0,
    warnings,
    note: "Nothing was converted. No code was created.",
  });
  applyCookie(response, actor.cookieToSet);
  return response;
}

function applyCookie(response: NextResponse, cookie?: string) {
  if (cookie) {
    response.cookies?.set(GUEST_COOKIE, cookie, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }
}
