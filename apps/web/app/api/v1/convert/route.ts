export const dynamic = "force-dynamic";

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

  const targetAdapter = getAdapter(targetBookmaker);
  const warnings: string[] = [];
  let convertedCode: string | null = null;
  let convertedLegs = 0;

  if (!targetAdapter.resolveSelections || !targetAdapter.exportSlip) {
    warnings.push(`Code conversion to ${target} is not available yet.`);
  } else {
    try {
      const { resolved, dropped, notes } = await targetAdapter.resolveSelections(slip.legs);
      warnings.push(...notes);
      for (const d of dropped) {
        warnings.push(`${d.leg.homeTeam} vs ${d.leg.awayTeam} (${d.leg.marketLabelRaw}): ${d.reason}.`);
      }
      if (resolved.length === 0) {
        warnings.push("No legs could be converted.");
      } else {
        const exported = await targetAdapter.exportSlip(resolved);
        convertedCode = exported.code;
        convertedLegs = resolved.length;
      }
    } catch (error) {
      warnings.push((error as Error).message);
    }
  }

  const response = ok({
    sourceBookmaker: bookmaker,
    targetBookmaker,
    code,
    convertedCode,
    legCount: convertedLegs,
    warnings,
    note: convertedCode
      ? `New ${target} code with ${convertedLegs} legs. Odds are ${target}'s when you paste it.`
      : "Nothing was converted. No code was created.",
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
