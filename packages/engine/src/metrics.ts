import type { Grade, Verdict } from "@oddsense/shared";
import { defaultConfig, type EngineConfig } from "./config";

export interface LegInput {
  pFinal: number;
  odds: number;
}

export function clampProbability(p: number, config: EngineConfig = defaultConfig): number {
  if (!Number.isFinite(p)) return config.minProbability;
  return Math.min(config.maxProbability, Math.max(config.minProbability, p));
}

export function fairOdds(p: number): number {
  return p > 0 ? 1 / p : Infinity;
}

export function valueEdge(p: number, odds: number): number {
  return p * odds - 1;
}

export function slipMetrics(legs: LegInput[]): {
  jointProbability: number;
  totalOdds: number;
  expectedLegsLost: number;
  valueEdge: number;
} {
  const jointProbability = legs.reduce((acc, leg) => acc * leg.pFinal, 1);
  const totalOdds = legs.reduce((acc, leg) => acc * leg.odds, 1);
  const expectedLegsLost = legs.reduce((acc, leg) => acc + (1 - leg.pFinal), 0);
  return { jointProbability, totalOdds, expectedLegsLost, valueEdge: jointProbability * totalOdds - 1 };
}

export function verdictFor(pFinal: number, grade: Grade, config: EngineConfig = defaultConfig): Verdict {
  if (pFinal < config.verdictCut) return "CUT";
  if (pFinal >= config.verdictKeep && grade !== "C") return "KEEP";
  return "MAYBE";
}
