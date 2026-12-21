import type { BookmakerId } from "@oddsense/shared";
import { matchFixture } from "@oddsense/football-data";
import { isOpen, recordFailure, recordSuccess } from "../circuit-breaker";
import { politeFetch } from "../http";
import { AdapterError, type BookmakerAdapter, type FetchCtx, type NormalisedLeg, type NormalisedSlip } from "../types";
import { mapBet9jaMarket } from "./market-map";

const COUPON_URL = "https://coupon.bet9ja.com/mobile/feapi/CouponAjax/GetBookABetCoupon";
const BUNDLE_URL = "https://sports.bet9ja.com/mobile/feapi/PalimpsestAjax/GetEventsInDailyBundleV3?SPORTID=1&DISP=1000&DISPH=0&LIMIT=500";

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
      const mapped = mapBet9jaMarket(marketName, selectionName, undefined, { homeTeam: teams.home, awayTeam: teams.away });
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

  async resolveSelections(legs) {
    const bundle = await loadBundle();
    const candidates = bundle.events.map((e) => {
      const [home, away] = String(e.N ?? "").split(" - ");
      const kickoff = `${String(e.D ?? "").replace(" ", "T")}Z`;
      return {
        id: String(e.ID),
        home: home ?? "",
        away: away ?? "",
        league: "",
        kickoffAt: new Date(kickoff).toISOString(),
      };
    });
    const byId = new Map(bundle.events.map((e) => [String(e.ID), e]));
    const resolved: NormalisedLeg[] = [];
    const dropped: { leg: NormalisedLeg; reason: string }[] = [];
    const notes: string[] = [];

    for (const leg of legs) {
      let effectiveKey = leg.marketKey;
      if (!effectiveKey) {
        effectiveKey = fallbackMarketKey(leg.marketLabelRaw, leg.pickLabelRaw);
        if (effectiveKey) {
          notes.push(`${leg.homeTeam} vs ${leg.awayTeam}: ${leg.marketLabelRaw} is not offered, converted as ${effectiveKey}.`);
        }
      }
      if (!effectiveKey) {
        dropped.push({ leg, reason: "Market is not supported" });
        continue;
      }
      const match = matchFixture(
        { home: leg.homeTeam, away: leg.awayTeam, kickoffUtc: leg.kickoffUtc },
        candidates,
      );
      let event: BundleEvent | null = match ? byId.get(match.fixtureId) ?? null : null;
      let forcedKey: string | undefined;

      if (!event) {
        const gid = findGroupId(leg.league, bundle.groups);
        if (gid) {
          const groupEvents = await loadGroup(gid);
          const picked = pickEventByOdds(groupEvents, leg, effectiveKey);
          if (picked) {
            event = picked.event;
            forcedKey = picked.key;
          }
        }
      }

      if (!event) {
        dropped.push({ leg, reason: "Game not found at Bet9ja" });
        continue;
      }

      const keys = selectionKeysFor(effectiveKey);
      const key = forcedKey ?? keys.find((k) => event!.O[k] !== undefined);
      const odds = key && event ? Number(event.O[key]) : NaN;
      if (!event || !key || !Number.isFinite(odds)) {
        dropped.push({ leg, reason: "Market not offered at Bet9ja" });
        continue;
      }

      resolved.push({
        ...leg,
        odds,
        marketLabelRaw: marketNameFor(key, bundle.markets) || leg.marketLabelRaw,
        raw: {
          selectionKey: `${event.ID}$${key}`,
          E_ID: event.ID,
          E_C: event.C,
          M_NAME: marketNameFor(key, bundle.markets),
          SGN: leg.pickLabelRaw,
          V: event.O[key],
          STARTDATEUTC: event.D,
        },
      });
    }

    return { resolved, dropped, notes };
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

interface BundleEvent {
  ID: unknown;
  D: unknown;
  N: unknown;
  C: unknown;
  O: Record<string, string>;
}

interface Bundle {
  events: BundleEvent[];
  markets: Map<string, string>;
  groups: Map<string, string>;
}

let bundleCache: { at: number; data: Bundle } | null = null;
const groupCache = new Map<string, { at: number; events: BundleEvent[] }>();

function normaliseLeague(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function findGroupId(league: string | undefined, groups: Map<string, string>): string | undefined {
  if (!league) return undefined;
  const wanted = normaliseLeague(league);
  const exact = groups.get(wanted);
  if (exact) return exact;
  for (const [name, id] of groups) {
    if (name.includes(wanted) || wanted.includes(name)) return id;
  }
  return undefined;
}

async function loadBundle(): Promise<Bundle> {
  if (bundleCache && Date.now() - bundleCache.at < 5 * 60 * 1000) return bundleCache.data;

  const res = await politeFetch("bet9ja", BUNDLE_URL, {
    headers: { Referer: "https://sports.bet9ja.com/", Origin: "https://sports.bet9ja.com" },
  });
  if (!res.ok) throw new AdapterError("UPSTREAM_UNAVAILABLE", `Bet9ja returned ${res.status}.`, true);

  const json = asDict(await res.json());
  const data = asDict(json?.D);
  const markets = new Map<string, string>();
  if (Array.isArray(data?.MK)) {
    for (const mk of data.MK as Dict[]) {
      const id = str(mk.ID);
      const name = str(mk.NAME);
      if (id && name) markets.set(id, name);
    }
  }
  const events: BundleEvent[] = Array.isArray(data?.E)
    ? (data.E as Dict[]).map((e) => ({
        ID: e.ID,
        D: e.D,
        N: e.N,
        C: e.C,
        O: (asDict(e.O) ?? {}) as Record<string, string>,
      }))
    : [];

  const groups = new Map<string, string>();
  for (const event of data?.E && Array.isArray(data.E) ? (data.E as Dict[]) : []) {
    const gn = str(event.GN);
    const gid = event.GID;
    if (gn && gid !== undefined) groups.set(normaliseLeague(gn), String(gid));
  }

  const bundle = { events, markets, groups };
  bundleCache = { at: Date.now(), data: bundle };
  return bundle;
}

function marketNameFor(key: string, markets: Map<string, string>): string {
  for (const [id, name] of markets) {
    if (key === id || key.startsWith(`${id}@`) || key.startsWith(`${id}_`)) return name;
  }
  return "";
}

function selectionKeysFor(marketKey: string): string[] {  const [type, a, b, c] = marketKey.split(":");
  if (type === "1X2") return a === "HOME" ? ["S_1X2_1"] : a === "DRAW" ? ["S_1X2_X"] : ["S_1X2_2"];
  if (type === "DC") return [`S_DC_${a}`];
  if (type === "OU") return [`S_OU@${a}_${b === "OVER" ? "O" : "U"}`];
  if (type === "BTTS") return a === "YES" ? ["S_GGNG_Y"] : ["S_GGNG_N"];
  if (type === "DNB") return a === "HOME" ? ["S_DNB_1"] : ["S_DNB_2"];
  if (type === "HT") {
    if (a === "OU") return [`S_OU1T@${b}_${c === "OVER" ? "O" : "U"}`];
    if (a === "1X2") return [`S_1X21T_${b === "HOME" ? "1" : b === "DRAW" ? "X" : "2"}`];
  }
  return [];
}

function fallbackMarketKey(marketLabel: string, pickLabel: string): string | null {
  const m = marketLabel.toLowerCase();
  const p = pickLabel.toLowerCase();

  if (m.includes("1x2") && !m.includes("&")) {
    if (p.includes("home")) return "1X2:HOME";
    if (p.includes("draw")) return "1X2:DRAW";
    if (p.includes("away")) return "1X2:AWAY";
  }
  if (m.includes("double chance") && !m.includes("&")) {
    if (p.includes("home") && p.includes("draw")) return "DC:1X";
    if (p.includes("home") && p.includes("away")) return "DC:12";
    if (p.includes("draw") && p.includes("away")) return "DC:X2";
  }
  if (m.startsWith("over/under") && !m.includes("half") && !m.includes("&")) {
    const line = p.match(/\d+(?:\.\d+)?/)?.[0];
    const side = p.includes("over") ? "OVER" : p.includes("under") ? "UNDER" : null;
    if (line && side) return `OU:${line}:${side}`;
  }
  return null;
}

async function loadGroup(gid: string): Promise<BundleEvent[]> {
  const cached = groupCache.get(gid);
  if (cached && Date.now() - cached.at < 5 * 60 * 1000) return cached.events;

  const res = await politeFetch(
    "bet9ja",
    `https://sports.bet9ja.com/mobile/feapi/PalimpsestAjax/GetEventsInGroupV2?GROUPID=${gid}&DISP=0&GROUPMARKETID=1`,
    { headers: { Referer: "https://sports.bet9ja.com/", Origin: "https://sports.bet9ja.com" } },
  );
  if (!res.ok) throw new AdapterError("UPSTREAM_UNAVAILABLE", `Bet9ja returned ${res.status}.`, true);

  const json = asDict(await res.json());
  const data = asDict(json?.D);
  const events: BundleEvent[] = Array.isArray(data?.E)
    ? (data.E as Dict[]).map((e) => ({
        ID: e.ID,
        D: e.D,
        N: e.N,
        C: e.C,
        O: (asDict(e.O) ?? {}) as Record<string, string>,
      }))
    : [];
  groupCache.set(gid, { at: Date.now(), events });
  return events;
}

function pickEventByOdds(
  events: BundleEvent[],
  leg: NormalisedLeg,
  marketKey: string,
): { event: BundleEvent; key: string; confidence: number } | null {
  const kickoff = new Date(leg.kickoffUtc).getTime();
  const keys = selectionKeysFor(marketKey);
  const pSource = 1 / leg.odds;
  const scored: { event: BundleEvent; key: string; distance: number }[] = [];

  for (const event of events) {
    const start = new Date(`${String(event.D ?? "").replace(" ", "T")}Z`).getTime();
    if (!Number.isFinite(start) || Math.abs(start - kickoff) > 15 * 60 * 1000) continue;
    for (const key of keys) {
      const target = Number(event.O[key]);
      if (!Number.isFinite(target) || target <= 1) continue;
      scored.push({ event, key, distance: Math.abs(pSource - 1 / target) });
      break;
    }
  }

  scored.sort((a, b) => a.distance - b.distance);
  const best = scored[0];
  if (!best || best.distance > 0.12) return null;
  const second = scored[1];
  if (second && second.distance - best.distance < 0.04) return null;
  return { event: best.event, key: best.key, confidence: 1 - best.distance };
}
