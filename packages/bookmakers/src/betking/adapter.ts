import type { BookmakerId } from "@oddsense/shared";
import { isOpen, recordFailure, recordSuccess } from "../circuit-breaker";
import { politeFetch } from "../http";
import { AdapterError, type BookmakerAdapter, type FetchCtx, type NormalisedLeg, type NormalisedSlip } from "../types";
import { mapBetkingMarket } from "./market-map";

const BOOKED_URL = "https://www.betking.com/api/sports/v1/bet/Booked";

type Dict = Record<string, unknown>;

function asDict(value: unknown): Dict | null {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Dict) : null;
}

function str(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

function num(value: unknown): number | undefined {
  const n = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(n) ? n : undefined;
}

function list(value: unknown): Dict[] {
  return Array.isArray(value) ? value.map(asDict).filter((v): v is Dict => Boolean(v)) : [];
}

function splitMatch(matchName: string | undefined): { home?: string; away?: string } {
  if (!matchName) return {};
  const [home, away] = matchName.split(" - ");
  return { home: home?.trim(), away: away?.trim() };
}

export const betkingAdapter: BookmakerAdapter = {
  id: "betking" as BookmakerId,
  displayName: "BetKing",
  codePattern: /^[A-Z0-9]{5,10}$/i,
  supportsExport: false,
  importAvailable: true,

  async fetchSlip(code: string, _ctx?: FetchCtx): Promise<NormalisedSlip> {
    const key = "betking";
    if (isOpen(key)) {
      throw new AdapterError("UPSTREAM_UNAVAILABLE", "BetKing is temporarily paused after repeated errors.", true);
    }

    let response: Response;
    try {
      response = await politeFetch("betking", `${BOOKED_URL}/${encodeURIComponent(code)}/en`);
    } catch {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_UNAVAILABLE", "Could not reach BetKing.", true);
    }

    if (response.status === 429) {
      throw new AdapterError("RATE_LIMITED", "BetKing is rate limiting us.", true);
    }
    if (!response.ok) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_UNAVAILABLE", `BetKing returned ${response.status}.`, true);
    }

    const json = asDict(await response.json());
    const status = num(json?.ResponseStatus);
    const coupon = asDict(json?.BookedCoupon);

    if (!coupon) {
      recordSuccess(key);
      throw new AdapterError("CODE_NOT_FOUND", "We could not find that BetKing code.");
    }

    if (status === 405) {
      recordSuccess(key);
      throw new AdapterError("CODE_EXPIRED", "This code has expired. Codes lapse when the first game kicks off.");
    }

    if (status !== 1) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_CHANGED", `BetKing returned status ${status ?? "unknown"}.`);
    }

    const selections = list(coupon.Odds);
    const legs: NormalisedLeg[] = [];

    for (const s of selections) {
      const teams = splitMatch(str(s.MatchName));
      const odds = num(s.OddValue) ?? num(s.ConfirmedOddValue);
      const marketName = str(s.MarketName) ?? "";
      const selectionName = str(s.SelectionName) ?? "";
      const mapped = mapBetkingMarket(marketName, selectionName);
      const kickoff = str(s.EventDate);

      if (!teams.home || !teams.away || !odds) continue;

      legs.push({
        externalEventId: String(s.EventId ?? s.ProviderEventId ?? ""),
        sport: str(s.SportName)?.toLowerCase() === "football" ? "football" : "other",
        league: str(s.TournamentName),
        country: str(s.EventName),
        homeTeam: teams.home,
        awayTeam: teams.away,
        kickoffUtc: kickoff ? new Date(kickoff).toISOString() : new Date().toISOString(),
        marketKey: mapped.marketKey,
        marketLabelRaw: marketName,
        pickKey: mapped.pickKey,
        pickLabelRaw: selectionName,
        odds,
        status: s.Expired ? "VOID" : "UPCOMING",
        raw: { OddId: s.OddId, SelectionId: s.SelectionId, MarketId: s.MarketId, EventId: s.EventId },
      });
    }

    if (legs.length === 0) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_CHANGED", "No legs could be read from the BetKing response.");
    }

    recordSuccess(key);
    const kickoffs = legs.map((l) => new Date(l.kickoffUtc).getTime()).filter((n) => Number.isFinite(n));

    return {
      bookmaker: "betking",
      code,
      fetchedAt: new Date().toISOString(),
      expiresAt: kickoffs.length ? new Date(Math.min(...kickoffs)).toISOString() : undefined,
      totalOdds: num(coupon.TotalOdds) ?? legs.reduce((acc, leg) => acc * leg.odds, 1),
      legs,
    };
  },

  async healthCheck() {
    const started = Date.now();
    try {
      const res = await politeFetch("betking", `${BOOKED_URL}/HEALTHCHECK1/en`);
      return { ok: res.ok, latencyMs: Date.now() - started, detail: `HTTP ${res.status}` };
    } catch (error) {
      return { ok: false, latencyMs: Date.now() - started, detail: (error as Error).message };
    }
  },
};
