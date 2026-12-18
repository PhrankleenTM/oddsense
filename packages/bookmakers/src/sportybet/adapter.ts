import type { BookmakerId } from "@oddsense/shared";
import { isOpen, recordFailure, recordSuccess } from "../circuit-breaker";
import { politeFetch } from "../http";
import { AdapterError, type BookmakerAdapter, type FetchCtx, type NormalisedLeg, type NormalisedSlip } from "../types";
import { mapMarket } from "./market-map";

const SHARE_URL = "https://www.sportybet.com/api/ng/orders/share";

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

export const sportybetAdapter: BookmakerAdapter = {
  id: "sportybet" as BookmakerId,
  displayName: "Sportybet",
  codePattern: /^[A-Z0-9]{5,12}$/i,
  supportsExport: false,
  importAvailable: true,

  async fetchSlip(code: string, _ctx?: FetchCtx): Promise<NormalisedSlip> {
    const key = "sportybet";
    if (isOpen(key)) {
      throw new AdapterError("UPSTREAM_UNAVAILABLE", "Sportybet is temporarily paused after repeated errors.", true);
    }

    let response: Response;
    try {
      response = await politeFetch("sportybet", `${SHARE_URL}/${encodeURIComponent(code)}`);
    } catch {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_UNAVAILABLE", "Could not reach Sportybet.", true);
    }

    if (response.status === 429) {
      throw new AdapterError("RATE_LIMITED", "Sportybet is rate limiting us.", true);
    }
    if (!response.ok) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_UNAVAILABLE", `Sportybet returned ${response.status}.`, true);
    }

    const json = asDict(await response.json());
    const bizCode = num(json?.bizCode);
    const message = str(json?.message);

    if (bizCode !== undefined && bizCode !== 10000) {
      recordSuccess(key);
      if (message?.toLowerCase().includes("invalid") || message?.toLowerCase().includes("not found")) {
        throw new AdapterError("CODE_NOT_FOUND", message);
      }
      if (message?.toLowerCase().includes("expired")) {
        throw new AdapterError("CODE_EXPIRED", message);
      }
      throw new AdapterError("CODE_NOT_FOUND", message ?? "Sportybet rejected the code.");
    }

    const data = asDict(json?.data);
    const outcomes = Array.isArray(data?.outcomes) ? data.outcomes : Array.isArray(data?.events) ? data.events : null;

    if (!data || !outcomes) {
      recordFailure(key);
      throw new AdapterError(
        "UPSTREAM_CHANGED",
        "Sportybet response shape has not been verified against a real slip yet.",
      );
    }

    const legs: NormalisedLeg[] = [];
    for (const item of outcomes) {
      const o = asDict(item);
      if (!o) continue;
      const home = str(o.homeTeamName) ?? str(o.homeTeam);
      const away = str(o.awayTeamName) ?? str(o.awayTeam);
      const odds = num(o.odds);
      const kickoff = num(o.startTime) ?? str(o.startTime);
      if (!home || !away || !odds) continue;

      const marketLabel = str(o.marketDesc) ?? str(o.marketName) ?? "";
      const pickLabel = str(o.outcomeDesc) ?? str(o.outcomeName) ?? "";
      const mapped = mapMarket(marketLabel, pickLabel, str(o.specifier));
      const kickoffDate = typeof kickoff === "number" ? new Date(kickoff).toISOString() : kickoff;

      legs.push({
        externalEventId: str(o.eventId) ?? "",
        sport: "football",
        league: str(o.sportName) ?? str(o.leagueName),
        homeTeam: home,
        awayTeam: away,
        kickoffUtc: kickoffDate ? new Date(kickoffDate).toISOString() : new Date().toISOString(),
        marketKey: mapped.marketKey,
        marketLabelRaw: marketLabel,
        specifier: str(o.specifier),
        pickKey: mapped.pickKey,
        pickLabelRaw: pickLabel,
        odds,
        status: "UPCOMING",
        raw: o,
      });
    }

    if (legs.length === 0) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_CHANGED", "No legs could be read from the Sportybet response.");
    }

    recordSuccess(key);
    return {
      bookmaker: "sportybet",
      code,
      fetchedAt: new Date().toISOString(),
      totalOdds: legs.reduce((acc, leg) => acc * leg.odds, 1),
      legs,
    };
  },

  async healthCheck() {
    const started = Date.now();
    try {
      const res = await politeFetch("sportybet", `${SHARE_URL}/HEALTHCHECK1`);
      return { ok: res.ok, latencyMs: Date.now() - started, detail: `HTTP ${res.status}` };
    } catch (error) {
      return { ok: false, latencyMs: Date.now() - started, detail: (error as Error).message };
    }
  },
};
