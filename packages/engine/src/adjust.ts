import { defaultConfig, type EngineConfig } from "./config";

export function formFactor(
  recentGoalDiffs: number[],
  longMean: number,
  longSd: number,
  config: EngineConfig = defaultConfig,
): number {
  if (recentGoalDiffs.length === 0) return 1;
  const recentMean = recentGoalDiffs.reduce((a, b) => a + b, 0) / recentGoalDiffs.length;
  const sd = longSd > 0 ? longSd : 1;
  const z = (recentMean - longMean) / sd;
  const delta = Math.max(-config.formClamp, Math.min(config.formClamp, config.formScale * z));
  return 1 + delta;
}

export interface ContextAdjustments {
  keyPlayersOutHome?: number;
  keyPlayersOutAway?: number;
  restDaysHome?: number;
  restDaysAway?: number;
  decidedSecondLeg?: boolean;
}

export function applyContext(
  lambdaHome: number,
  lambdaAway: number,
  ctx: ContextAdjustments,
): { lambdaHome: number; lambdaAway: number } {
  let lh = lambdaHome;
  let la = lambdaAway;

  if ((ctx.keyPlayersOutHome ?? 0) >= 3) {
    lh *= 0.97;
    la *= 0.97;
  }
  if ((ctx.keyPlayersOutAway ?? 0) >= 3) {
    la *= 0.97;
    lh *= 0.97;
  }

  if ((ctx.restDaysHome ?? 99) < 3 && (ctx.restDaysAway ?? 0) > 5) lh *= 0.98;
  if ((ctx.restDaysAway ?? 99) < 3 && (ctx.restDaysHome ?? 0) > 5) la *= 0.98;

  if (ctx.decidedSecondLeg) {
    lh *= 0.97;
    la *= 0.97;
  }

  return { lambdaHome: lh, lambdaAway: la };
}

export interface H2hRecord {
  n: number;
  homeWins: number;
  draws: number;
  awayWins: number;
  avgGoals?: number;
}

export function h2hAdjust1x2(
  pModel: { home: number; draw: number; away: number },
  h2h: H2hRecord,
  config: EngineConfig = defaultConfig,
): { home: number; draw: number; away: number } {
  if (h2h.n < 3) return pModel;
  const k = config.h2hPrior;
  const w = config.wH2h;
  const raw = { home: h2h.homeWins / h2h.n, draw: h2h.draws / h2h.n, away: h2h.awayWins / h2h.n };
  const adjusted = {
    home: ((h2h.n * raw.home + k * pModel.home) / (h2h.n + k)) * w + (1 - w) * pModel.home,
    draw: ((h2h.n * raw.draw + k * pModel.draw) / (h2h.n + k)) * w + (1 - w) * pModel.draw,
    away: ((h2h.n * raw.away + k * pModel.away) / (h2h.n + k)) * w + (1 - w) * pModel.away,
  };
  const sum = adjusted.home + adjusted.draw + adjusted.away;
  return { home: adjusted.home / sum, draw: adjusted.draw / sum, away: adjusted.away / sum };
}

export function h2hAdjustGoals(
  modelAvgGoals: number,
  h2h: H2hRecord,
  config: EngineConfig = defaultConfig,
): number {
  if (h2h.n < 3 || h2h.avgGoals === undefined) return modelAvgGoals;
  const k = config.h2hPrior;
  const w = config.wH2hGoals;
  const shrunk = (h2h.n * h2h.avgGoals + k * modelAvgGoals) / (h2h.n + k);
  return (1 - w) * modelAvgGoals + w * shrunk;
}
