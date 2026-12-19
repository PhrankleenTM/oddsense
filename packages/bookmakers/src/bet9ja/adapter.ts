import type { BookmakerId } from "@oddsense/shared";
import { isOpen, recordFailure, recordSuccess } from "../circuit-breaker";
import { politeFetch } from "../http";
import { AdapterError, type BookmakerAdapter, type FetchCtx, type NormalisedLeg, type NormalisedSlip } from "../types";
import { mapBet9jaMarket } from "./market-map";

const COUPON_URL = "https://coupon.bet9ja.com/mobile/feapi/CouponAjax/GetBookABetCoupon";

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

function splitMatch(name: string | undefined): { home?: string; away?: string } {
  if (!name) return {};
  const [home, away] = name.split(" - ");
  return { home: home?.trim(), away: away?.trim() };
}

export const bet9jaAdapter: BookmakerAdapter = {
  id: "bet9ja" as BookmakerId,
  displayName: "Bet9ja",
  codePattern: /^[A-Z0-9]{6,16}$/i,
  supportsExport: true,
  importAvailable: true,

  async fetchSlip(code: string, _ctx?: FetchCtx): Promise<NormalisedSlip> {
    const key = "bet9ja";
    if (isOpen(key)) {
      throw new AdapterError("UPSTREAM_UNAVAILABLE", "Bet9ja is temporarily paused after repeated errors.", true);
    }

    let response: Response;
    try {
      response = await politeFetch("bet9ja", `${COUPON_URL}?couponCode=${encodeURIComponent(code)}`, {
        headers: { Referer: "https://sports.bet9ja.com/", Origin: "https://sports.bet9ja.com" },
      });
    } catch {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_UNAVAILABLE", "Could not reach Bet9ja.", true);
    }

    if (response.status === 429) {
      throw new AdapterError("RATE_LIMITED", "Bet9ja is rate limiting us.", true);
    }
    if (!response.ok) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_UNAVAILABLE", `Bet9ja returned ${response.status}.`, true);
    }

    const json = asDict(await response.json());
    const result = str(json?.R);

    if (result !== "OK") {
      recordSuccess(key);
      const detail = asDict(json?.D);
      const errorCode = num(detail?.ERROR_CODE);
      throw new AdapterError("CODE_NOT_FOUND", errorCode === 333 ? "We could not find that Bet9ja code." : "Bet9ja rejected the code.");
    }

    const data = asDict(json?.D);
    const selections = asDict(data?.O);
    if (!data || !selections) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_CHANGED", "Bet9ja returned no selections.");
    }

    const legs: NormalisedLeg[] = [];
    for (const [selectionKey, value] of Object.entries(selections)) {
      const s = asDict(value);
      if (!s) continue;
      const teams = splitMatch(str(s.E_NAME));
      const odds = num(s.V);
      const kickoff = str(s.STARTDATEUTC);
      if (!teams.home || !teams.away || !odds) continue;

      const marketName = str(s.M_NAME) ?? "";
      const selectionName = str(s.SGN) ?? "";
      const mapped = mapBet9jaMarket(marketName, selectionName);
      const startsAt = kickoff ? new Date(kickoff).getTime() : NaN;

      legs.push({
        externalEventId: String(s.E_ID ?? ""),
        sport: str(s.sportName)?.toLowerCase() === "soccer" ? "football" : "other",
        league: str(s.GN),
        homeTeam: teams.home,
        awayTeam: teams.away,
        kickoffUtc: Number.isFinite(startsAt) ? new Date(startsAt).toISOString() : new Date().toISOString(),
        marketKey: mapped.marketKey,
        marketLabelRaw: marketName,
        pickKey: mapped.pickKey,
        pickLabelRaw: selectionName,
        odds,
        status: Number.isFinite(startsAt) && startsAt > Date.now() ? "UPCOMING" : "UNKNOWN",
        raw: { ...s, selectionKey },
      });
    }

    if (legs.length === 0) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_CHANGED", "No legs could be read from the Bet9ja response.");
    }

    recordSuccess(key);
    const kickoffs = legs.map((l) => new Date(l.kickoffUtc).getTime()).filter((n) => Number.isFinite(n));

    return {
      bookmaker: "bet9ja",
      code,
      fetchedAt: new Date().toISOString(),
      expiresAt: kickoffs.length ? new Date(Math.min(...kickoffs)).toISOString() : undefined,
      totalOdds: legs.reduce((acc, leg) => acc * leg.odds, 1),
      legs,
    };
  },

  async healthCheck() {
    const started = Date.now();
    try {
      const res = await politeFetch("bet9ja", `${COUPON_URL}?couponCode=HEALTHCHECK`, {
        headers: { Referer: "https://sports.bet9ja.com/", Origin: "https://sports.bet9ja.com" },
      });
      return { ok: res.ok, latencyMs: Date.now() - started, detail: `HTTP ${res.status}` };
    } catch (error) {
      return { ok: false, latencyMs: Date.now() - started, detail: (error as Error).message };
    }
  },

  async exportSlip(legs) {
    const evs: Record<string, unknown> = {};
    const oddsMap: Record<string, string> = {};

    for (const leg of legs) {
      const raw = (leg.raw ?? {}) as Record<string, unknown>;
      const selectionKey = typeof raw.selectionKey === "string" ? raw.selectionKey : undefined;
      const eventId = raw.E_ID;
      const eventCode = raw.E_C;
      if (!selectionKey || eventId === undefined || eventCode === undefined) {
        throw new AdapterError("UPSTREAM_CHANGED", "A kept leg is missing Bet9ja selection details. Re-import the slip.");
      }
      const sid = selectionKey.split("$")[1] ?? "";
      const kickoff = leg.kickoffUtc ? new Date(leg.kickoffUtc) : new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const startdate = `${kickoff.getUTCFullYear()}/${pad(kickoff.getUTCMonth() + 1)}/${pad(kickoff.getUTCDate())} ${pad(kickoff.getUTCHours())}:${pad(kickoff.getUTCMinutes())}:${pad(kickoff.getUTCSeconds())}`;

      evs[selectionKey] = {
        id: selectionKey,
        eventId: Number(eventId),
        eventCode: String(eventCode),
        eventName: `${leg.homeTeam} v ${leg.awayTeam}`,
        market: leg.marketLabelRaw,
        sid,
        sign: null,
        GN: leg.league ?? "",
        leagueName: leg.league ?? "",
        SG: null,
        startdate,
        oddValue: String(leg.odds),
        hnd: "",
        sportName: "Soccer",
      };
      oddsMap[selectionKey] = String(leg.odds);
    }

    const totalOdds = legs.reduce((acc, leg) => acc * leg.odds, 1);
    const stake = 150;
    const betslip = {
      BETS: [
        {
          BSTYPE: 0,
          TAB: 0,
          NUMLINES: legs.length,
          COMB: 1,
          TYPE: legs.length,
          STAKE: stake,
          POTWINMIN: totalOdds * stake,
          POTWINMAX: totalOdds * stake,
          BONUSMIN: 0,
          BONUSMAX: 0,
          ODDMIN: totalOdds,
          ODDMAX: totalOdds,
          ODDS: oddsMap,
          FIXED: {},
        },
      ],
      EVS: evs,
      IMPERSONIZE: 0,
    };

    const body = `BETSLIP=${encodeURIComponent(JSON.stringify(betslip))}&IS_PASSBET=0`;
    const res = await politeFetch("bet9ja", "https://apigw.bet9ja.com/sportsbook/placebet/BookABetV2?source=mobile", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        Referer: "https://sports.bet9ja.com/",
        Origin: "https://sports.bet9ja.com",
      },
      body,
    });

    if (!res.ok) throw new AdapterError("UPSTREAM_UNAVAILABLE", `Bet9ja returned ${res.status}.`, true);
    const json = asDict(await res.json());
    const first = Array.isArray(json?.data) ? asDict(json.data[0]) : null;
    const code = str(first?.RIS);
    if (num(json?.status) !== 1 || !code) {
      throw new AdapterError("UPSTREAM_CHANGED", "Bet9ja did not return a booking code.");
    }
    return { code, url: `https://sports.bet9ja.com/Mobile/?bookABetCode=${code}` };
  },
};
