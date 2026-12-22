import { politeFetch } from "../http";
import { AdapterError } from "../types";

const EVENT_URL = "https://sports.bet9ja.com/mobile/feapi/PalimpsestAjax/GetEvent";

const cache = new Map<string, { at: number; data: Record<string, string> }>();

function powerDevig(odds: number[]): number[] {
  const f = (c: number) => odds.reduce((acc, o) => acc + Math.pow(o, -1 / c), 0) - 1;
  let lo = 0.01;
  let hi = 10;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  const c = (lo + hi) / 2;
  const raw = odds.map((o) => Math.pow(o, -1 / c));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((p) => p / sum);
}

function family(marketKey: string): { keys: string[]; index: number } | null {
  const [type, a, b] = marketKey.split(":");
  if (type === "1X2") {
    const index = a === "HOME" ? 0 : a === "DRAW" ? 1 : a === "AWAY" ? 2 : -1;
    return index < 0 ? null : { keys: ["S_1X2_1", "S_1X2_X", "S_1X2_2"], index };
  }
  if (type === "OU") {
    const index = b === "OVER" ? 0 : b === "UNDER" ? 1 : -1;
    return index < 0 ? null : { keys: [`S_OU@${a}_O`, `S_OU@${a}_U`], index };
  }
  if (type === "BTTS") {
    const index = a === "YES" ? 0 : a === "NO" ? 1 : -1;
    return index < 0 ? null : { keys: ["S_GGNG_Y", "S_GGNG_N"], index };
  }
  if (type === "DC") {
    const index = a === "1X" ? 0 : a === "12" ? 1 : a === "X2" ? 2 : -1;
    return index < 0 ? null : { keys: ["S_DC_1X", "S_DC_12", "S_DC_X2"], index };
  }
  if (type === "DNB") {
    const index = a === "HOME" ? 0 : a === "AWAY" ? 1 : -1;
    return index < 0 ? null : { keys: ["S_DNB_1", "S_DNB_2"], index };
  }
  return null;
}

async function selections(eventId: string): Promise<Record<string, string>> {
  const hit = cache.get(eventId);
  if (hit && Date.now() - hit.at < 5 * 60 * 1000) return hit.data;

  const res = await politeFetch("bet9ja", `${EVENT_URL}?EVENTID=${encodeURIComponent(eventId)}&ISCODE=0`, {
    headers: { Referer: "https://sports.bet9ja.com/", Origin: "https://sports.bet9ja.com" },
  });
  if (!res.ok) throw new AdapterError("UPSTREAM_UNAVAILABLE", `Bet9ja returned ${res.status}.`, true);

  const json = (await res.json()) as { D?: { O?: Record<string, string> } };
  const data = json.D?.O ?? {};
  cache.set(eventId, { at: Date.now(), data });
  return data;
}

export async function bet9jaImplied(eventId: string, marketKey: string): Promise<number | null> {
  const fam = family(marketKey);
  if (!fam) return null;

  const oddsMap = await selections(eventId);
  const odds = fam.keys.map((key) => Number(oddsMap[key]));
  if (odds.some((o) => !Number.isFinite(o) || o <= 1)) return null;

  const probs = powerDevig(odds);
  return probs[fam.index] ?? null;
}
