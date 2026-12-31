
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
const MIN_RATE = 1e-6;
const MAX_RATE = 10;
const MAX_LINE_SEARCH = 30;

interface Parameters {
  mu: number;
  homeAdvantage: number;
  rho: number;
  attack: Record<string, number>;
  defence: Record<string, number>;
}

interface Gradients {
  mu: number;
  homeAdvantage: number;
  rho: number;
  attack: Record<string, number>;
  defence: Record<string, number>;
}

function weightOf(match: MatchResult, asOf: number, xi: number): number {
  const ageDays = Math.max(
    0,
    (asOf - new Date(match.date).getTime()) / DAY_MS,
  );

  return Math.exp(-xi * ageDays);
}

function logFactorial(k: number): number {
  let result = 0;

  for (let i = 2; i <= k; i++) {
    result += Math.log(i);
  }

  return result;
}

function safeRate(logRate: number): number {
  return Math.max(
    MIN_RATE,
    Math.min(MAX_RATE, Math.exp(logRate)),
  );
}

function isRateActive(logRate: number): boolean {
  return (
    logRate > Math.log(MIN_RATE) &&
    logRate < Math.log(MAX_RATE)
  );
}

function createGradients(attack: Record<string, number>): Gradients {
  return {
    mu: 0,
    homeAdvantage: 0,
    rho: 0,
    attack: Object.fromEntries(
      Object.keys(attack).map((team) => [team, 0]),
    ),
    defence: Object.fromEntries(
      Object.keys(attack).map((team) => [team, 0]),
    ),
  };
}

function evaluate(
  matches: MatchResult[],
  asOf: number,
  parameters: Parameters,
  config: EngineConfig,
  totalWeight: number,
  calculateGradients = false,
): { objective: number; gradients?: Gradients } {
  const { mu, homeAdvantage, rho, attack, defence } = parameters;

  const gradients = calculateGradients
    ? createGradients(attack)
    : undefined;

  let weightedLogLikelihood = 0;

  for (const match of matches) {
    const weight = weightOf(match, asOf, config.xi);

    const rawHome =
      mu +
      homeAdvantage +
      attack[match.homeTeamId]! -
      defence[match.awayTeamId]!;

    const rawAway =
      mu +
      attack[match.awayTeamId]! -
      defence[match.homeTeamId]!;

    const lh = safeRate(rawHome);
    const la = safeRate(rawAway);

    const correction = tau(
      match.homeGoals,
      match.awayGoals,
      lh,
      la,
      rho,
    );

    if (correction <= 0 || !Number.isFinite(correction)) {
      return { objective: -Infinity };
    }

    const x = match.homeGoals;
    const y = match.awayGoals;

    const logProbability =
      Math.log(correction) -
      lh +
      x * Math.log(lh) -
      logFactorial(x) -
      la +
      y * Math.log(la) -
      logFactorial(y);

    if (!Number.isFinite(logProbability)) {
      return { objective: -Infinity };
    }

    weightedLogLikelihood += weight * logProbability;

    if (!gradients) continue;

    // Derivatives of log(tau) with respect to
    // log(lambda home), log(lambda away), and rho.
    let correctionHome = 0;
    let correctionAway = 0;
    let correctionRho = 0;

    if (x === 0 && y === 0) {
      correctionHome = -lh * la * rho / correction;
      correctionAway = -lh * la * rho / correction;
      correctionRho = -lh * la / correction;
    } else if (x === 0 && y === 1) {
      correctionHome = lh * rho / correction;
      correctionRho = lh / correction;
    } else if (x === 1 && y === 0) {
      correctionAway = la * rho / correction;
      correctionRho = la / correction;
    } else if (x === 1 && y === 1) {
      correctionRho = -1 / correction;
    }

    const homeGradient = isRateActive(rawHome)
      ? x - lh + correctionHome
      : 0;

    const awayGradient = isRateActive(rawAway)
      ? y - la + correctionAway
      : 0;

    gradients.mu += weight * (homeGradient + awayGradient);
    gradients.homeAdvantage += weight * homeGradient;
    gradients.rho += weight * correctionRho;

    gradients.attack[match.homeTeamId]! += weight * homeGradient;
    gradients.defence[match.awayTeamId]! -= weight * homeGradient;

    gradients.attack[match.awayTeamId]! += weight * awayGradient;
    gradients.defence[match.homeTeamId]! -= weight * awayGradient;
  }

  const attackValues = Object.values(attack);
  const defenceValues = Object.values(defence);

  let penalty = 0;

  for (const value of attackValues) {
    penalty += value * value;
  }

  for (const value of defenceValues) {
    penalty += value * value;
  }

  // Optimise average weighted log-likelihood so the
  // regularisation strength does not depend on dataset size.
  const objective =
    weightedLogLikelihood / totalWeight -
    config.l2 * penalty;

  if (!gradients) {
    return { objective };
  }

  gradients.mu /= totalWeight;
  gradients.homeAdvantage /= totalWeight;
  gradients.rho /= totalWeight;

  for (const team of Object.keys(attack)) {
    gradients.attack[team] =
      gradients.attack[team]! / totalWeight -
      2 * config.l2 * attack[team]!;

    gradients.defence[team] =
      gradients.defence[team]! / totalWeight -
      2 * config.l2 * defence[team]!;
  }

  return { objective, gradients };
}

function gradientNorm(gradients: Gradients): number {
  let sum = gradients.mu ** 2 +
    gradients.homeAdvantage ** 2 +
    gradients.rho ** 2;

  for (const value of Object.values(gradients.attack)) {
    sum += value * value;
  }

  for (const value of Object.values(gradients.defence)) {
    sum += value * value;
  }

  return Math.sqrt(sum);
}

function fitStep(
  parameters: Parameters,
  gradients: Gradients,
  step: number,
  rhoBounds: readonly [number, number],
): Parameters {
  const nextAttack: Record<string, number> = {};
  const nextDefence: Record<string, number> = {};

  for (const team of Object.keys(parameters.attack)) {
    nextAttack[team] =
      parameters.attack[team]! +
      step * gradients.attack[team]!;

    nextDefence[team] =
      parameters.defence[team]! +
      step * gradients.defence[team]!;
  }

  const teams = Object.keys(nextAttack);

  const meanAttack =
    Object.values(nextAttack).reduce((a, b) => a + b, 0) /
    teams.length;

  const meanDefence =
    Object.values(nextDefence).reduce((a, b) => a + b, 0) /
    teams.length;

  // Centre attack and defence ratings to identify the model.
  for (const team of teams) {
    nextAttack[team] = nextAttack[team]! - meanAttack;
    nextDefence[team] = nextDefence[team]! - meanDefence;
  }

  return {
    mu:
      parameters.mu +
      step * gradients.mu +
      meanAttack -
      meanDefence,

    homeAdvantage:
      parameters.homeAdvantage +
      step * gradients.homeAdvantage,

    rho: Math.max(
      rhoBounds[0],
      Math.min(
        rhoBounds[1],
        parameters.rho + step * gradients.rho,
      ),
    ),

    attack: nextAttack,
    defence: nextDefence,
  };
}

export function fitDixonColes(
  matches: MatchResult[],
  options: { asOf?: Date | string; config?: EngineConfig } = {},
): FittedRatings {
  const config = options.config ?? defaultConfig;

  if (
    !Number.isFinite(config.xi) ||
    config.xi < 0 ||
    !Number.isFinite(config.learningRate) ||
    config.learningRate <= 0 ||
    !Number.isFinite(config.l2) ||
    config.l2 < 0 ||
    !Number.isInteger(config.maxIterations) ||
    config.maxIterations < 1 ||
    !Number.isFinite(config.tolerance) ||
    config.tolerance <= 0 ||
    config.rhoBounds.length !== 2 ||
    !config.rhoBounds.every(Number.isFinite) ||
    config.rhoBounds[0] > config.rhoBounds[1]
  ) {
    throw new Error("Invalid Dixon-Coles training configuration");
  }

  const valid = matches.filter((match) => {
    const date = new Date(match.date).getTime();

    return (
      Number.isFinite(date) &&
      typeof match.homeTeamId === "string" &&
      match.homeTeamId.trim().length > 0 &&
      typeof match.awayTeamId === "string" &&
      match.awayTeamId.trim().length > 0 &&
      match.homeTeamId !== match.awayTeamId &&
      Number.isInteger(match.homeGoals) &&
      Number.isInteger(match.awayGoals) &&
      match.homeGoals >= 0 &&
      match.awayGoals >= 0
    );
  });

  if (valid.length < 2) {
    throw new Error("Need at least 2 valid matches to fit ratings");
  }

  const asOf = options.asOf
    ? new Date(options.asOf).getTime()
    : Math.max(
        ...valid.map((match) => new Date(match.date).getTime()),
      );

  if (!Number.isFinite(asOf)) {
    throw new Error("Invalid training cutoff date");
  }

  const usable = valid.filter(
    (match) => new Date(match.date).getTime() <= asOf,
  );

  if (usable.length < 2) {
    throw new Error("Need at least 2 matches before the training cutoff");
  }

  const attack: Record<string, number> = {};
  const defence: Record<string, number> = {};

  let totalGoals = 0;

  for (const match of usable) {
    attack[match.homeTeamId] ??= 0;
    attack[match.awayTeamId] ??= 0;

    defence[match.homeTeamId] ??= 0;
    defence[match.awayTeamId] ??= 0;

    totalGoals += match.homeGoals + match.awayGoals;
  }

  const averageGoals = totalGoals / (2 * usable.length);

  const totalWeight = usable.reduce(
    (sum, match) => sum + weightOf(match, asOf, config.xi),
    0,
  );

  if (!Number.isFinite(totalWeight) || totalWeight <= 0) {
    throw new Error("Invalid training weights");
  }

  const parameters: Parameters = {
    mu: Math.log(Math.max(MIN_RATE, averageGoals)),
    homeAdvantage: 0.15,
    rho: 0,
    attack,
    defence,
  };

  const rhoBounds = config.rhoBounds as readonly [number, number];

  let current = evaluate(
    usable,
    asOf,
    parameters,
    config,
    totalWeight,
  ).objective;

  if (!Number.isFinite(current)) {
    throw new Error("Initial Dixon-Coles likelihood is invalid");
  }

  let iterations = 0;

  for (let iter = 0; iter < config.maxIterations; iter++) {
    iterations = iter + 1;

    const result = evaluate(
      usable,
      asOf,
      parameters,
      config,
      totalWeight,
      true,
    );

    const gradients = result.gradients!;

    if (gradientNorm(gradients) <= config.tolerance) {
      break;
    }

    let step = config.learningRate;
    let accepted = false;
    let improvement = 0;

    let candidate: Parameters | undefined;

    // Backtracking line search.
    for (let attempt = 0; attempt < MAX_LINE_SEARCH; attempt++) {
      const proposed = fitStep(
        parameters,
        gradients,
        step,
        rhoBounds,
      );

      const proposedObjective = evaluate(
        usable,
        asOf,
        proposed,
        config,
        totalWeight,
      ).objective;

      if (
        Number.isFinite(proposedObjective) &&
        proposedObjective > current
      ) {
        candidate = proposed;
        improvement = proposedObjective - current;
        current = proposedObjective;
        accepted = true;
        break;
      }

      step *= 0.5;
    }

    if (!accepted || !candidate) {
      break;
    }

    parameters.mu = candidate.mu;
    parameters.homeAdvantage = candidate.homeAdvantage;
    parameters.rho = candidate.rho;

    Object.assign(parameters.attack, candidate.attack);
    Object.assign(parameters.defence, candidate.defence);

    if (improvement <= config.tolerance) {
      break;
    }
  }

  const finalEvaluation = evaluate(
    usable,
    asOf,
    parameters,
    config,
    totalWeight,
  );

  if (!Number.isFinite(finalEvaluation.objective)) {
    throw new Error("Dixon-Coles fitting produced an invalid objective");
  }

  return {
    mu: parameters.mu,
    homeAdvantage: parameters.homeAdvantage,
    rho: parameters.rho,
    attack: parameters.attack,
    defence: parameters.defence,

    // Return the penalised objective on the original
    // weighted log-likelihood scale.
    logLikelihood: finalEvaluation.objective * totalWeight,

    matchesUsed: usable.length,
    iterations,
  };
}
