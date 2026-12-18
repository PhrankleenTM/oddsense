import { defaultConfig, type EngineConfig } from "./config";
import type { Grade } from "@oddsense/shared";

export function logit(p: number): number {
  const clamped = Math.min(1 - 1e-9, Math.max(1e-9, p));
  return Math.log(clamped / (1 - clamped));
}

export function invLogit(x: number): number {
  return 1 / (1 + Math.exp(-x));
}

export function devig(odds: number[], method: "power" | "proportional" = "power"): number[] {
  const valid = odds.filter((o) => Number.isFinite(o) && o > 1);
  if (valid.length !== odds.length || odds.length < 2) {
    throw new Error("Odds must be numbers greater than 1");
  }
  const implied = odds.map((o) => 1 / o);
  const overround = implied.reduce((a, b) => a + b, 0);

  if (method === "proportional") {
    return implied.map((p) => p / overround);
  }

  const f = (c: number) => odds.reduce((acc, o) => acc + Math.pow(o, -1 / c), 0) - 1;
  let lo = 0.01;
  let hi = 10;
  if (f(lo) > 0) return implied.map((p) => p / overround);
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) > 0) hi = mid;
    else lo = mid;
  }
  const c = (lo + hi) / 2;
  const probs = odds.map((o) => Math.pow(o, -1 / c));
  const sum = probs.reduce((a, b) => a + b, 0);
  return probs.map((p) => p / sum);
}

export function blend(
  pModel: number,
  pMarket: number | null,
  grade: Grade,
  config: EngineConfig = defaultConfig,
): number {
  if (pMarket === null) return pModel;
  const wMarket = grade === "C" ? config.wMarketGradeC : config.wMarket;
  const wModel = 1 - wMarket;
  return invLogit(wModel * logit(pModel) + wMarket * logit(pMarket));
}
