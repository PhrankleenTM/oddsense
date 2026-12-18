import type { BookmakerId } from "@oddsense/shared";
import { isOpen, recordFailure, recordSuccess } from "../circuit-breaker";
import { politeFetch } from "../http";
import { AdapterError, type BookmakerAdapter, type FetchCtx, type NormalisedLeg, type NormalisedSlip } from "../types";
import { mapSportybetMarket } from "./market-map";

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

function list(value: unknown): Dict[] {
  return Array.isArray(value) ? value.map(asDict).filter((v): v is Dict => Boolean(v)) : [];
}

function legStatus(matchStatus: string | undefined): NormalisedLeg["status"] {
  const s = (matchStatus ?? "").toLowerCase();
  if (s.includes("not start") || s.includes("notstarted")) return "UPCOMING";
  if (s.includes("finish") || s.includes("ended")) return "FINISHED";
  if (s.includes("postponed") || s.includes("cancel")) return "VOID";
  if (s) return "LIVE";
  return "UNKNOWN";
}

export const sportybetAdapter: BookmakerAdapter = {
  id: "sportybet" as BookmakerId,
  displayName: "Sportybet",
  codePattern: /^[A-Z0-9]{5,12}$/i,
  supportsExport: true,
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
      const msg = (message ?? "").toLowerCase();
      if (msg.includes("expired")) throw new AdapterError("CODE_EXPIRED", message ?? "Code expired.");
      throw new AdapterError("CODE_NOT_FOUND", message ?? "Sportybet rejected the code.");
    }

    const data = asDict(json?.data);
    const outcomes = list(data?.outcomes);

    if (!data) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_CHANGED", "Sportybet returned no slip data.");
    }

    const deadline = num(data.deadline);
    if (deadline && deadline < Date.now()) {
      throw new AdapterError("CODE_EXPIRED", "This code has expired.");
    }

    const legs: NormalisedLeg[] = [];
    for (const event of outcomes) {
      const home = str(event.homeTeamName);
      const away = str(event.awayTeamName);
      const kickoff = num(event.estimateStartTime);
      const sport = asDict(event.sport);
      const category = asDict(sport?.category);
      const tournament = asDict(category?.tournament);
      const status = legStatus(str(event.matchStatus));

      for (const market of list(event.markets)) {
        const marketLabel = str(market.desc) ?? str(market.name) ?? "";
        const specifier = str(market.specifier);
        for (const outcome of list(market.outcomes)) {
          const odds = num(outcome.odds);
          const pickLabel = str(outcome.desc) ?? "";
          if (!home || !away || !odds) continue;
          const mapped = mapSportybetMarket(marketLabel, pickLabel, specifier);
          legs.push({
            externalEventId: str(event.eventId) ?? "",
            sport: str(sport?.name)?.toLowerCase() === "football" ? "football" : "other",
            league: str(tournament?.name),
            country: str(category?.name),
            homeTeam: home,
            awayTeam: away,
            kickoffUtc: kickoff ? new Date(kickoff).toISOString() : new Date().toISOString(),
            marketKey: mapped.marketKey,
            marketLabelRaw: marketLabel,
            specifier,
            pickKey: mapped.pickKey,
            pickLabelRaw: pickLabel,
            odds,
            status,
            raw: { marketId: market.id, outcomeId: outcome.id, eventId: event.eventId, specifier },
          });
        }
      }
    }

    if (legs.length === 0) {
      recordFailure(key);
      throw new AdapterError("UPSTREAM_CHANGED", "No legs could be read from the Sportybet response.");
    }

    recordSuccess(key);
    const reported = num(data.displayTotalOdds);
    return {
      bookmaker: "sportybet",
      code,
      fetchedAt: new Date().toISOString(),
      expiresAt: deadline ? new Date(deadline).toISOString() : undefined,
      totalOdds: reported ?? legs.reduce((acc, leg) => acc * leg.odds, 1),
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

  async exportSlip(legs) {
    const selections = legs.map((leg) => {
      const raw = (leg.raw ?? {}) as { eventId?: string; marketId?: string; outcomeId?: string; specifier?: string | null };
      if (!raw.eventId || !raw.marketId || !raw.outcomeId) {
        throw new AdapterError("UPSTREAM_CHANGED", "A kept leg is missing its Sportybet selection ids.");
      }
      return {
        eventId: raw.eventId,
        marketId: raw.marketId,
        specifier: raw.specifier ?? null,
        outcomeId: raw.outcomeId,
      };
    });

    const res = await politeFetch("sportybet", SHARE_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Referer: "https://www.sportybet.com/ng/",
        Origin: "https://www.sportybet.com",
      },
      body: JSON.stringify({ selections }),
    });

    if (!res.ok) throw new AdapterError("UPSTREAM_UNAVAILABLE", `Sportybet returned ${res.status}.`, true);
    const json = asDict(await res.json());
    const data = asDict(json?.data);
    const code = str(data?.shareCode);
    if (num(json?.bizCode) !== 10000 || !code) {
      throw new AdapterError("UPSTREAM_CHANGED", str(json?.message) ?? "Sportybet did not return a booking code.");
    }
    return { code, url: str(data?.shareURL) };
  },
};
