export const dynamic = "force-dynamic";

import { bookmakerHealth, slipLegs, slips, teamAliases, teams } from "@oddsense/db";
import { AdapterError, getAdapter } from "@oddsense/bookmakers";
import { EspnProvider, baseName, espnSlugForLeague, matchFixture, type ProviderFixture } from "@oddsense/football-data";
import { BOOKMAKERS } from "@oddsense/shared";
import { eq, sql } from "drizzle-orm";
import { createHash } from "node:crypto";
import { z } from "zod";
import { resolveActor } from "@/lib/actor";
import { errorStatus, fail, ok } from "@/lib/api";
import { cacheGet, cacheSet } from "@/lib/cache";
import { getDb } from "@/lib/db";
import { getFootballProvider } from "@/lib/football";
import { upsertFixture } from "@/lib/fixtures";
import { GUEST_COOKIE } from "@/lib/guest";
import { rateLimit } from "@/lib/rate-limit";
import type { NormalisedSlip } from "@oddsense/bookmakers";

const bodySchema = z.object({
  bookmaker: z.enum(BOOKMAKERS),
  code: z
    .string()
    .trim()
    .toUpperCase()
    .min(4)
    .max(20)
    .regex(/^[A-Z0-9]+$/, "Codes are letters and numbers only."),
  title: z.string().trim().max(80).optional(),
});

const statusMap = {
  UPCOMING: "UPCOMING",
  LIVE: "LIVE",
  FINISHED: "FINISHED",
  VOID: "VOID",
  UNKNOWN: "UNKNOWN",
} as const;

export async function POST(request: Request) {
  const actor = await resolveActor(request);

  const json = await request.json().catch(() => null);
  const parsed = bodySchema.safeParse(json);
  if (!parsed.success) {
    return fail("VALIDATION_ERROR", "Check the bookmaker and code.", 400, parsed.error.flatten());
  }
  const { bookmaker, code, title } = parsed.data;

  if (!actor.ageConfirmed) {
    return fail("AGE_NOT_CONFIRMED", "Confirm you are 18 or older first.", 403);
  }

  const actorKey = actor.userId ?? actor.guestId!;
  const limited = rateLimit(`import:${actorKey}`, 10, 60_000);
  if (!limited.allowed) {
    const res = fail("RATE_LIMITED", "Too many imports. Try again shortly.", 429, { retryAfter: limited.retryAfter });
    res.headers.set("Retry-After", String(limited.retryAfter));
    return res;
  }

  const adapter = getAdapter(bookmaker);
  if (!adapter.codePattern.test(code)) {
    return fail("VALIDATION_ERROR", "That code does not look right for this bookmaker.", 400);
  }

  const cacheKey = `slip:${bookmaker}:${code}`;
  let normalised = cacheGet<NormalisedSlip>(cacheKey);

  if (!normalised) {
    try {
      normalised = await adapter.fetchSlip(code);
      cacheSet(cacheKey, normalised, 10 * 60 * 1000);
    } catch (error) {
      if (error instanceof AdapterError) {
        await recordHealth(bookmaker, false, error.message);
        return fail(error.code, error.message, errorStatus[error.code] ?? 503);
      }
      return fail("UPSTREAM_UNAVAILABLE", "The bookmaker could not be reached.", 503);
    }
  }

  await recordHealth(bookmaker, true);

  const db = getDb();
  const codeHash = createHash("sha256").update(`${bookmaker}:${code}`).digest("hex");
  const kickoffs = normalised.legs.map((l) => new Date(l.kickoffUtc).getTime()).filter((n) => Number.isFinite(n));
  const expiresAt = kickoffs.length ? new Date(Math.min(...kickoffs)) : undefined;

  const [slip] = await db
    .insert(slips)
    .values({
      user_id: actor.userId ?? null,
      guest_session_id: actor.guestId ?? null,
      bookmaker,
      source: "code",
      booking_code: code,
      code_hash: codeHash,
      total_odds: normalised.totalOdds.toFixed(3),
      leg_count: normalised.legs.length,
      expires_at: expiresAt,
      fetched_at: new Date(),
      title,
    })
    .returning();

  const insertedLegs = await db
    .insert(slipLegs)
    .values(
      normalised.legs.map((leg, i) => ({
        slip_id: slip!.id,
        position: i + 1,
        external_event_id: leg.externalEventId,
        sport: leg.sport,
        league_raw: leg.league,
        home_raw: leg.homeTeam,
        away_raw: leg.awayTeam,
        kickoff_at: new Date(leg.kickoffUtc),
        market_key: leg.marketKey,
        market_label_raw: leg.marketLabelRaw,
        specifier: leg.specifier,
        pick_key: leg.pickKey,
        pick_label_raw: leg.pickLabelRaw,
        odds: leg.odds.toFixed(3),
        status: statusMap[leg.status],
        analysable: false,
        unanalysable_reason: leg.marketKey ? "UNMATCHED" : "UNSUPPORTED_MARKET",
        raw: leg.raw,
      })),
    )
    .returning();

  const provider = getFootballProvider();
  try {
    const aliasRows = await db
      .select({ alias: teamAliases.normalised_alias, name: teams.name })
      .from(teamAliases)
      .innerJoin(teams, eq(teams.id, teamAliases.team_id))
      .where(eq(teamAliases.status, "approved"));
    const aliases = new Map(aliasRows.map((row) => [row.alias, row.name]));

    const upcoming = insertedLegs.filter((l) => l.kickoff_at && l.status === "UPCOMING");
    const dates = [...new Set(upcoming.map((l) => l.kickoff_at!.toISOString().slice(0, 10)))].slice(0, 5);
    const slugs = [
      ...new Set(
        upcoming
          .map((l) => espnSlugForLeague(l.league_raw, l.country_raw))
          .filter((s): s is string => Boolean(s)),
      ),
    ].slice(0, 10);

    const matchingProvider =
      provider instanceof EspnProvider && slugs.length > 0 ? new EspnProvider({ leagueSlugs: slugs }) : provider;

    const byDate = new Map<string, ProviderFixture[]>();
    await Promise.all(
      dates.map(async (date) => {
        try {
          byDate.set(date, await matchingProvider.fixturesByDate(date));
        } catch {
          byDate.set(date, []);
        }
      }),
    );

    for (const leg of upcoming) {
      const candidates = byDate.get(leg.kickoff_at!.toISOString().slice(0, 10)) ?? [];
      if (candidates.length === 0) continue;

      const match = matchFixture(
        {
          home: leg.home_raw,
          away: leg.away_raw,
          league: leg.league_raw ?? undefined,
          kickoffUtc: leg.kickoff_at!.toISOString(),
        },
        candidates.map((f) => ({
          id: f.id,
          home: f.homeTeam.name,
          away: f.awayTeam.name,
          league: f.league,
          kickoffAt: f.kickoffAt,
        })),
        aliases,
      );
      if (!match) continue;

      const candidate = candidates.find((f) => f.id === match.fixtureId);
      if (!candidate) continue;

      const fixtureRowId = await upsertFixture(db, candidate);
      await db
        .update(slipLegs)
        .set({
          fixture_id: fixtureRowId,
          match_confidence: match.confidence.toFixed(3),
          match_method: match.method,
          match_swapped: match.swapped,
          analysable: Boolean(leg.market_key),
          unanalysable_reason: leg.market_key ? null : "UNSUPPORTED_MARKET",
        })
        .where(eq(slipLegs.id, leg.id));

      if (match.confidence >= 0.9) {
        const [homeTeamRow] = await db.select().from(teams).where(eq(teams.provider_id, candidate.homeTeam.id)).limit(1);
        const [awayTeamRow] = await db.select().from(teams).where(eq(teams.provider_id, candidate.awayTeam.id)).limit(1);
        if (homeTeamRow && awayTeamRow) {
          await db
            .insert(teamAliases)
            .values([
              { team_id: homeTeamRow.id, alias: leg.home_raw, normalised_alias: baseName(leg.home_raw), source: `bookmaker:${bookmaker}` },
              { team_id: awayTeamRow.id, alias: leg.away_raw, normalised_alias: baseName(leg.away_raw), source: `bookmaker:${bookmaker}` },
            ])
            .onConflictDoNothing();
        }
      }
    }
  } catch (error) {
    console.warn("auto-match failed", error);
  }

  const finalLegs = await db.select().from(slipLegs).where(eq(slipLegs.slip_id, slip!.id)).orderBy(slipLegs.position);

  const response = ok(
    {
      id: slip!.id,
      bookmaker,
      code,
      totalOdds: normalised.totalOdds,
      legCount: normalised.legs.length,
      expiresAt: expiresAt?.toISOString() ?? null,
      legs: finalLegs.map((leg) => ({
        id: leg.id,
        position: leg.position,
        homeRaw: leg.home_raw,
        awayRaw: leg.away_raw,
        leagueRaw: leg.league_raw,
        kickoffAt: leg.kickoff_at?.toISOString() ?? null,
        marketKey: leg.market_key,
        marketLabel: leg.market_label_raw,
        pickLabel: leg.pick_label_raw,
        odds: Number(leg.odds),
        status: leg.status,
        fixture: null,
        matchConfidence: leg.match_confidence ? Number(leg.match_confidence) : null,
        matchMethod: leg.match_method,
        analysable: leg.analysable,
        unanalysableReason: leg.unanalysable_reason,
      })),
      summary: {
        analysable: finalLegs.filter((l) => l.analysable).length,
        unanalysable: finalLegs.filter((l) => l.unanalysable_reason === "UNSUPPORTED_MARKET").length,
        unmatched: finalLegs.filter((l) => !l.fixture_id).length,
        started: finalLegs.filter((l) => l.status === "LIVE").length,
        finished: finalLegs.filter((l) => l.status === "FINISHED").length,
      },
    },
    { status: 201 },
  );

  if (actor.cookieToSet) {
    response.cookies.set(GUEST_COOKIE, actor.cookieToSet, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 30,
      path: "/",
    });
  }

  return response;
}

async function recordHealth(bookmaker: (typeof BOOKMAKERS)[number], success: boolean, error?: string) {
  const db = getDb();
  if (success) {
    await db
      .update(bookmakerHealth)
      .set({ last_success_at: new Date(), success_24h: sql`${bookmakerHealth.success_24h} + 1` })
      .where(eq(bookmakerHealth.bookmaker, bookmaker));
  } else {
    await db
      .update(bookmakerHealth)
      .set({ last_error_at: new Date(), last_error: error ?? "Unknown error", failure_24h: sql`${bookmakerHealth.failure_24h} + 1` })
      .where(eq(bookmakerHealth.bookmaker, bookmaker));
  }
}
