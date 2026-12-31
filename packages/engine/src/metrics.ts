
import type { Grade, Verdict } from "@oddsense/shared";
import { defaultConfig, type EngineConfig } from "./config";

export interface SettlementProb {
  win: number;
  halfWin: number;
  push: number;
  halfLoss: number;
  loss: number;
}

export interface LegInput {
  /** Unconditional probability of a full win. */
  pFinal: number;
  odds: number;
  /** Probability of a half win. */
  pHalfWin?: number;
  /** Probability of a full push. */
  pPush?: number;
  /** Probability of a half loss. */
  pHalfLoss?: number;
  /** Probability of a full loss. Defaults to the remaining probability. */
  pLoss?: number;
}

interface SettlementWeights {
  winWeight: number;
  lossWeight: number;
  push: number;
}

function settlementWeights(
  probabilities: SettlementProb,
): SettlementWeights | null {
  const values = [
    probabilities.win,
    probabilities.halfWin,
    probabilities.push,
    probabilities.halfLoss,
    probabilities.loss,
  ];

  if (
    values.some((value) => !Number.isFinite(value) || value < 0) ||
    Math.abs(values.reduce((sum, value) => sum + value, 0) - 1) > 1e-8
  ) {
    return null;
  }

  return {
    winWeight: probabilities.win + probabilities.halfWin * 0.5,
    lossWeight: probabilities.loss + probabilities.halfLoss * 0.5,
    push: probabilities.push,
  };
}

function probabilitiesFromLeg(leg: LegInput): SettlementProb | null {
  const halfWin = leg.pHalfWin ?? 0;
  const push = leg.pPush ?? 0;
  const halfLoss = leg.pHalfLoss ?? 0;
  const loss =
    leg.pLoss ?? 1 - leg.pFinal - halfWin - push - halfLoss;

  const probabilities = {
    win: leg.pFinal,
    halfWin,
    push,
    halfLoss,
    loss,
  };

  return settlementWeights(probabilities) ? probabilities : null;
}

export function clampProbability(
  p: number,
  config: EngineConfig = defaultConfig,
): number {
  if (!Number.isFinite(p)) return config.minProbability;

  return Math.min(
    config.maxProbability,
    Math.max(config.minProbability, p),
  );
}

/** Fair decimal odds for a binary market without pushes. */
export function fairOdds(p: number): number {
  return p > 0 ? 1 / p : Infinity;
}

/**
 * Fair odds for a five-outcome settlement.
 *
 * Supports:
 * - fairOddsForSettlement(pWin, pPush) for legacy markets.
 * - fairOddsForSettlement(pWin, pHalfWin, pPush, pHalfLoss, pLoss)
 *   for five-outcome markets.
 */
export function fairOddsForSettlement(
  pWin: number,
  pPush?: number,
  pHalfWin?: number,
  pHalfLoss?: number,
  pLoss?: number,
): number {
  // Legacy two-argument form: full win, full push.
  if (
    pHalfWin === undefined &&
    pHalfLoss === undefined &&
    pLoss === undefined
  ) {
    const push = pPush ?? 0;
    const loss = 1 - pWin - push;

    if (
      !Number.isFinite(pWin) ||
      !Number.isFinite(push) ||
      pWin <= 0 ||
      push < 0 ||
      loss < -1e-9
    ) {
      return Infinity;
    }

    return (1 - push) / pWin;
  }

  const probabilities: SettlementProb = {
    win: pWin,
    halfWin: pHalfWin ?? 0,
    push: pPush ?? 0,
    halfLoss: pHalfLoss ?? 0,
    loss: pLoss ?? 0,
  };

  const weights = settlementWeights(probabilities);

  if (!weights || weights.winWeight <= 0) return Infinity;

  return 1 + weights.lossWeight / weights.winWeight;
}

/** Binary-market expected net return per unit stake. */
export function valueEdge(p: number, odds: number): number {
  return p * odds - 1;
}

/**
 * Expected net return for settlement markets.
 *
 * Supports the legacy three-argument form:
 * valueEdgeForSettlement(pWin, pPush, odds)
 *
 * And the five-outcome form:
 * valueEdgeForSettlement(pWin, pHalfWin, pPush, pHalfLoss, pLoss, odds)
 */
export function valueEdgeForSettlement(
  pWin: number,
  pPush: number,
  odds: number,
): number;
export function valueEdgeForSettlement(
  pWin: number,
  pHalfWin: number,
  pPush: number,
  pHalfLoss: number,
  pLoss: number,
  odds: number,
): number;
export function valueEdgeForSettlement(
  pWin: number,
  second: number,
  third: number,
  fourth?: number,
  fifth?: number,
  sixth?: number,
): number {
  if (fourth === undefined && fifth === undefined && sixth === undefined) {
    const pPush = second;
    const odds = third;
    const pLoss = 1 - pWin - pPush;

    if (
      !Number.isFinite(pWin) ||
      !Number.isFinite(pPush) ||
      !Number.isFinite(odds) ||
      odds <= 1 ||
      pWin < 0 ||
      pPush < 0 ||
      pLoss < -1e-9
    ) {
      return Number.NaN;
    }

    return pWin * (odds - 1) - Math.max(0, pLoss);
  }

  const probabilities: SettlementProb = {
    win: pWin,
    halfWin: second,
    push: third,
    halfLoss: fourth ?? 0,
    loss: fifth ?? 0,
  };
  const odds = sixth ?? Number.NaN;
  const weights = settlementWeights(probabilities);

  if (!weights || !Number.isFinite(odds) || odds <= 1) {
    return Number.NaN;
  }

  return weights.winWeight * (odds - 1) - weights.lossWeight;
}

/**
 * Calculates independent-leg accumulator metrics.
 *
 * jointProbability is the probability that every leg wins fully.
 * valueEdge is the expected net return per unit stake.
 * Half wins and half losses are included in expected return.
 */
export function slipMetrics(legs: LegInput[]): {
  jointProbability: number;
  totalOdds: number;
  expectedLegsLost: number;
  expectedLegsPushed: number;
  valueEdge: number;
} {
  const jointProbability = legs.reduce(
    (acc, leg) => acc * leg.pFinal,
    1,
  );

  const totalOdds = legs.reduce(
    (acc, leg) => acc * leg.odds,
    1,
  );

  const expectedLegsLost = legs.reduce((acc, leg) => {
    const probabilities = probabilitiesFromLeg(leg);
    if (!probabilities) return Number.NaN;

    return acc + probabilities.loss + probabilities.halfLoss * 0.5;
  }, 0);

  const expectedLegsPushed = legs.reduce(
    (acc, leg) => acc + (leg.pPush ?? 0),
    0,
  );

  const expectedReturn = legs.reduce((acc, leg) => {
    const probabilities = probabilitiesFromLeg(leg);

    if (!probabilities || !Number.isFinite(leg.odds) || leg.odds <= 1) {
      return Number.NaN;
    }

    const legExpectedReturn =
      probabilities.win * leg.odds +
      probabilities.halfWin * ((leg.odds + 1) / 2) +
      probabilities.push +
      probabilities.halfLoss * 0.5;

    return acc * legExpectedReturn;
  }, 1);

  return {
    jointProbability,
    totalOdds,
    expectedLegsLost,
    expectedLegsPushed,
    valueEdge: expectedReturn - 1,
  };
}

export function verdictFor(
  pFinal: number,
  grade: Grade,
  config: EngineConfig = defaultConfig,
): Verdict {
  if (pFinal < config.verdictCut) return "CUT";

  if (pFinal >= config.verdictKeep && grade !== "C") {
    return "KEEP";
  }

  return "MAYBE";
}
