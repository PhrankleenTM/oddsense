import type { BookmakerId } from "@oddsense/shared";
import { matchFixture } from "@oddsense/football-data";
import { isOpen, recordFailure, recordSuccess } from "../circuit-breaker";
import { politeFetch } from "../http";
import { AdapterError, type BookmakerAdapter, type FetchCtx, type NormalisedLeg, type NormalisedSlip } from "../types";
import { mapSportybetMarket } from "./market-map";

const SHARE_URL = "https://www.sportybet.com/api/ng/orders/share";
const EVENTS_URL = "https://www.sportybet.com/api/ng/factsCenter/liveOrPrematchEvents?sportId=sr:sport:1";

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

  async resolveSelections(legs) {
    const feed = await loadEventsFeed();
    const candidates = feed
      .map((event) => ({
        id: str(event.eventId) ?? "",
        home: str(event.homeTeamName) ?? "",
        away: str(event.awayTeamName) ?? "",
        league: str(asDict(asDict(asDict(event.sport)?.category)?.tournament)?.name) ?? "",
        kickoffAt: new Date(num(event.estimateStartTime) ?? Date.now()).toISOString(),
      }))
      .filter((c) => c.id && c.home && c.away);

    const byId = new Map(feed.map((e) => [str(e.eventId) ?? "", e]));
    const resolved: NormalisedLeg[] = [];
    const dropped: { leg: NormalisedLeg; reason: string }[] = [];
    const notes: string[] = [];

    for (const leg of legs) {
      if (!leg.marketKey) {
        dropped.push({ leg, reason: "Market is not supported" });
        continue;
      }
      const match = matchFixture(
        { home: leg.homeTeam, away: leg.awayTeam, league: leg.league, kickoffUtc: leg.kickoffUtc },
        candidates,
      );
      if (!match) {
        dropped.push({ leg, reason: "Game not found at Sportybet" });
        continue;
      }
      const event = byId.get(match.fixtureId);
      if (!event) {
        dropped.push({ leg, reason: "Game not found at Sportybet" });
        continue;
      }

      let hit: { odds: number; raw: Record<string, unknown> } | null = null;
      for (const market of list(event.markets)) {
        const marketLabel = str(market.desc) ?? str(market.name) ?? "";
        const specifier = str(market.specifier);
        for (const outcome of list(market.outcomes)) {
          const odds = num(outcome.odds);
          const pickLabel = str(outcome.desc) ?? "";
          if (!odds) continue;
          const mapped = mapSportybetMarket(marketLabel, pickLabel, specifier);
          if (mapped.marketKey !== leg.marketKey) continue;
          hit = {
            odds,
            raw: {
              eventId: event.eventId,
              marketId: market.id,
              outcomeId: outcome.id,
              specifier: specifier ?? null,
            },
          };
          break;
        }
        if (hit) break;
      }

      if (!hit) {
        dropped.push({ leg, reason: "Market not offered at Sportybet" });
        continue;
      }

      if (leg.marketKey.startsWith("HT:")) {
        notes.push(`${leg.homeTeam} vs ${leg.awayTeam}: half-time market mapped to Sportybet.`);
      }

      resolved.push({ ...leg, odds: hit.odds, raw: hit.raw });
    }

    return { resolved, dropped, notes };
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

let feedCache: { at: number; events: Dict[] } | null = null;

async function loadEventsFeed(): Promise<Dict[]> {
  if (feedCache && Date.now() - feedCache.at < 5 * 60 * 1000) return feedCache.events;

  const res = await politeFetch("sportybet", EVENTS_URL);
  if (!res.ok) throw new AdapterError("UPSTREAM_UNAVAILABLE", `Sportybet returned ${res.status}.`, true);

  const json = asDict(await res.json());
  const events: Dict[] = [];
  if (Array.isArray(json?.data)) {
    for (const group of json.data as Dict[]) {
      for (const event of list(group.events)) {
        const start = num(event.estimateStartTime) ?? 0;
        if (start && start < Date.now() - 5 * 60 * 1000) continue;
        events.push(event);
      }
    }
  }

  feedCache = { at: Date.now(), events };
  return events;
}
