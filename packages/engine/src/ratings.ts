import { defaultConfig, type EngineConfig } from "./config";
import { tau } from "./matrix";

export interface MatchResult {
  date: string | Date;
  homeTeamId: string;
  awayTeamId: string;
  homeGoals: number;
  awayGoals: number;
}

export interface FittedRatings {
  mu: number;
  homeAdvantage: number;
  rho: number;
  attack: Record<string, number>;
  defence: Record<string, number>;
  logLikelihood: number;
  matchesUsed: number;
  iterations: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function weightOf(match: MatchResult, asOf: number, xi: number): number {
  const ageDays = Math.max(0, (asOf - new Date(match.date).getTime()) / DAY_MS);
  return Math.exp(-xi * ageDays);
}

function logLikelihood(
  matches: MatchResult[],
  asOf: number,
  attack: Record<string, number>,
  defence: Record<string, number>,
  mu: number,
  homeAdvantage: number,
  rho: number,
  l2: number,
  xi: number,
): number {
  let ll = 0;
  for (const match of matches) {
    const w = weightOf(match, asOf, xi);
    const lh = Math.min(10, Math.exp(mu + homeAdvantage + (attack[match.homeTeamId] ?? 0) - (defence[match.awayTeamId] ?? 0)));
    const la = Math.min(10, Math.exp(mu + (attack[match.awayTeamId] ?? 0) - (defence[match.homeTeamId] ?? 0)));
    const t = tau(match.homeGoals, match.awayGoals, lh, la, rho);
    if (t <= 0) return -Infinity;
    const p =
      t *
      Math.exp(-lh + match.homeGoals * Math.log(lh || 1) - logFactorial(match.homeGoals)) *
      Math.exp(-la + match.awayGoals * Math.log(la || 1) - logFactorial(match.awayGoals));
    if (p <= 0) return -Infinity;
    ll += w * Math.log(p);
  }
  for (const value of Object.values(attack)) ll -= l2 * value * value;
  for (const value of Object.values(defence)) ll -= l2 * value * value;
  return ll;
}

function logFactorial(k: number): number {
  let out = 0;
  for (let i = 2; i <= k; i++) out += Math.log(i);
  return out;
}

export function fitDixonColes(
  matches: MatchResult[],
  options: { asOf?: Date | string; config?: EngineConfig } = {},
): FittedRatings {
  const config = options.config ?? defaultConfig;
  const usable = matches.filter((m) => Number.isFinite(m.homeGoals) && Number.isFinite(m.awayGoals));
  if (usable.length < 2) throw new Error("Need at least 2 matches to fit ratings");

  const latest = Math.max(...usable.map((m) => new Date(m.date).getTime()));
  const asOf = options.asOf ? new Date(options.asOf).getTime() : latest;

  const attack: Record<string, number> = {};
  const defence: Record<string, number> = {};

  let totalGoals = 0;
  for (const m of usable) {
    attack[m.homeTeamId] ??= 0;
    attack[m.awayTeamId] ??= 0;
    defence[m.homeTeamId] ??= 0;
    defence[m.awayTeamId] ??= 0;
    totalGoals += m.homeGoals + m.awayGoals;
  }

  let mu = Math.log(totalGoals / (2 * usable.length));
  let homeAdvantage = 0.15;
  let rho = 0;

  let previous = -Infinity;
  let iterations = 0;
  const totalWeight = usable.reduce((acc, m) => acc + weightOf(m, asOf, config.xi), 0);

  for (let iter = 0; iter < config.maxIterations; iter++) {
    iterations = iter + 1;
    const gAttack: Record<string, number> = {};
    const gDefence: Record<string, number> = {};
    let gMu = 0;
    let gHome = 0;

    for (const match of usable) {
      const w = weightOf(match, asOf, config.xi);
      const lh = Math.min(10, Math.exp(mu + homeAdvantage + (attack[match.homeTeamId] ?? 0) - (defence[match.awayTeamId] ?? 0)));
      const la = Math.min(10, Math.exp(mu + (attack[match.awayTeamId] ?? 0) - (defence[match.homeTeamId] ?? 0)));
      const rh = match.homeGoals - lh;
      const ra = match.awayGoals - la;

      gMu += w * (rh + ra);
      gHome += w * rh;
      gAttack[match.homeTeamId] = (gAttack[match.homeTeamId] ?? 0) + w * rh;
      gDefence[match.awayTeamId] = (gDefence[match.awayTeamId] ?? 0) - w * rh;
      gAttack[match.awayTeamId] = (gAttack[match.awayTeamId] ?? 0) + w * ra;
      gDefence[match.homeTeamId] = (gDefence[match.homeTeamId] ?? 0) - w * ra;
    }

    mu += (config.learningRate * gMu) / totalWeight;
    homeAdvantage += (config.learningRate * gHome) / totalWeight;
    for (const team of Object.keys(attack)) {
      attack[team] =
        attack[team]! +
        (config.learningRate * ((gAttack[team] ?? 0) / totalWeight - 2 * config.l2 * attack[team]!));
      defence[team] =
        defence[team]! +
        (config.learningRate * ((gDefence[team] ?? 0) / totalWeight - 2 * config.l2 * defence[team]!));
    }

    const meanAttack = Object.values(attack).reduce((a, b) => a + b, 0) / Object.keys(attack).length;
    for (const team of Object.keys(attack)) attack[team] = attack[team]! - meanAttack;
    mu += meanAttack;

    const ll = logLikelihood(usable, asOf, attack, defence, mu, homeAdvantage, rho, config.l2, config.xi);
    if (ll - previous < config.tolerance) {
      previous = ll;
      break;
    }
    previous = ll;
  }

  let bestRho = 0;
  let bestLl = -Infinity;
  for (let r = config.rhoBounds[0]; r <= config.rhoBounds[1] + 1e-9; r += 0.01) {
    const ll = logLikelihood(usable, asOf, attack, defence, mu, homeAdvantage, r, config.l2, config.xi);
    if (ll > bestLl) {
      bestLl = ll;
      bestRho = Number(r.toFixed(4));
    }
  }
  rho = bestRho;

  return {
    mu,
    homeAdvantage,
    rho,
    attack,
    defence,
    logLikelihood: bestLl,
    matchesUsed: usable.length,
    iterations,
  };
}
