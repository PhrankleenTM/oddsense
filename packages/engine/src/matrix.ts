
import { defaultConfig } from "./config";

export type Matrix = number[][];

export interface MarketProb {
  win: number;
  halfWin: number;
  push: number;
  halfLoss: number;
  loss: number;
}

type ComponentOutcome = "WIN" | "PUSH" | "LOSS";

function emptyMarketProb(): MarketProb {
  return { win: 0, halfWin: 0, push: 0, halfLoss: 0, loss: 0 };
}

function one(p: number): MarketProb {
  return {
    win: p,
    halfWin: 0,
    push: 0,
    halfLoss: 0,
    loss: 1 - p,
  };
}

function combineComponents(outcomes: ComponentOutcome[]): keyof MarketProb {
  const wins = outcomes.filter((v) => v === "WIN").length;
  const pushes = outcomes.filter((v) => v === "PUSH").length;
  const losses = outcomes.filter((v) => v === "LOSS").length;

  if (wins === outcomes.length) return "win";
  if (losses === outcomes.length) return "loss";
  if (pushes === outcomes.length) return "push";

  if (wins > 0 && losses === 0) return "halfWin";
  if (losses > 0 && wins === 0) return "halfLoss";

  // A mixed win/loss split is not expected for adjacent quarter lines.
  return "push";
}

function componentOutcome(value: number): ComponentOutcome {
  if (value > 0) return "WIN";
  if (value < 0) return "LOSS";
  return "PUSH";
}

function factorial(k: number): number {
  let out = 1;
  for (let i = 2; i <= k; i++) out *= i;
  return out;
}

export function poissonPmf(k: number, lambda: number): number {
  if (!Number.isInteger(k) || k < 0 || !Number.isFinite(lambda) || lambda < 0) {
    throw new Error("Invalid Poisson parameters");
  }
  if (lambda === 0) return k === 0 ? 1 : 0;

  return Math.exp(-lambda) * Math.pow(lambda, k) / factorial(k);
}

export function tau(
  x: number,
  y: number,
  lh: number,
  la: number,
  rho: number,
): number {
  if (x === 0 && y === 0) return 1 - lh * la * rho;
  if (x === 0 && y === 1) return 1 + lh * rho;
  if (x === 1 && y === 0) return 1 + la * rho;
  if (x === 1 && y === 1) return 1 - rho;
  return 1;
}

export function scorelineMatrix(
  lambdaHome: number,
  lambdaAway: number,
  rho: number,
  maxGoals: number = defaultConfig.maxGoals,
): Matrix {
  if (
    !Number.isFinite(lambdaHome) ||
    !Number.isFinite(lambdaAway) ||
    lambdaHome <= 0 ||
    lambdaAway <= 0 ||
    !Number.isFinite(rho) ||
    !Number.isInteger(maxGoals) ||
    maxGoals < 1
  ) {
    throw new Error("Invalid scoreline model parameters");
  }

  const m: Matrix = [];
  let sum = 0;

  for (let h = 0; h <= maxGoals; h++) {
    m[h] = [];

    for (let a = 0; a <= maxGoals; a++) {
      const p =
        tau(h, a, lambdaHome, lambdaAway, rho) *
        poissonPmf(h, lambdaHome) *
        poissonPmf(a, lambdaAway);

      m[h]![a] = Math.max(p, 0);
      sum += m[h]![a]!;
    }
  }

  if (!Number.isFinite(sum) || sum <= 0) {
    throw new Error("Empty scoreline matrix");
  }

  for (let h = 0; h <= maxGoals; h++) {
    for (let a = 0; a <= maxGoals; a++) {
      m[h]![a] = m[h]![a]! / sum;
    }
  }

  return m;
}

export function derive1x2(
  m: Matrix,
): { home: number; draw: number; away: number } {
  let home = 0;
  let draw = 0;
  let away = 0;

  for (let h = 0; h < m.length; h++) {
    for (let a = 0; a < m[h]!.length; a++) {
      const p = m[h]![a]!;

      if (h > a) home += p;
      else if (h === a) draw += p;
      else away += p;
    }
  }

  return { home, draw, away };
}

export function totalGoals(m: Matrix): number[] {
  const out: number[] = [];

  for (let h = 0; h < m.length; h++) {
    for (let a = 0; a < m[h]!.length; a++) {
      const t = h + a;
      out[t] = (out[t] ?? 0) + m[h]![a]!;
    }
  }

  return out.map((p) => p ?? 0);
}

export function teamGoals(
  m: Matrix,
  side: "home" | "away",
): number[] {
  const out: number[] = [];

  for (let h = 0; h < m.length; h++) {
    for (let a = 0; a < m[h]!.length; a++) {
      const goals = side === "home" ? h : a;
      out[goals] = (out[goals] ?? 0) + m[h]![a]!;
    }
  }

  return out.map((p) => p ?? 0);
}

export function btts(m: Matrix): { yes: number; no: number } {
  let yes = 0;

  for (let h = 1; h < m.length; h++) {
    for (let a = 1; a < m[h]!.length; a++) {
      yes += m[h]![a]!;
    }
  }

  return { yes, no: 1 - yes };
}

function settleOver(dist: number[], line: number): MarketProb {
  const result = emptyMarketProb();

  for (let goals = 0; goals < dist.length; goals++) {
    const p = dist[goals]!;
    const outcome =
      goals > line ? "win" :
      goals === line ? "push" :
      "loss";

    result[outcome] += p;
  }

  return result;
}

function reverseSettlement(result: MarketProb): MarketProb {
  return {
    win: result.loss,
    halfWin: result.halfLoss,
    push: result.push,
    halfLoss: result.halfWin,
    loss: result.win,
  };
}

function splitQuarterLine(line: number): number[] {
  if (Math.abs(line % 0.5) === 0.25) {
    return [line - 0.25, line + 0.25];
  }

  return [line];
}

function settleOverLine(dist: number[], line: number): MarketProb {
  const parts = splitQuarterLine(line);

  if (parts.length === 1) {
    return settleOver(dist, line);
  }

  const result = emptyMarketProb();

  for (let goals = 0; goals < dist.length; goals++) {
    const outcomes = parts.map((part) =>
      componentOutcome(goals - part),
    );
    const category = combineComponents(outcomes);
    result[category] += dist[goals]!;
  }

  return result;
}

/**
 * Asian handicap from the home team's perspective.
 * Quarter handicaps are settled as two equal stake components.
 */
function asianHandicap(m: Matrix, line: number): MarketProb {
  const parts = splitQuarterLine(line);
  const result = emptyMarketProb();

  for (let h = 0; h < m.length; h++) {
    for (let a = 0; a < m[h]!.length; a++) {
      const outcomes = parts.map((part) =>
        componentOutcome(h - a + part),
      );

      const category = combineComponents(outcomes);
      result[category] += m[h]![a]!;
    }
  }

  return result;
}

function validLine(value: string | undefined): number | null {
  if (value === undefined || value.trim() === "") return null;

  const line = Number(value);
  return Number.isFinite(line) ? line : null;
}

export function deriveMarket(
  m: Matrix,
  key: string,
): MarketProb | null {
  const parts = key.split(":");
  const type = parts[0];

  if (type === "1X2") {
    const r = derive1x2(m);

    if (parts[1] === "HOME") return one(r.home);
    if (parts[1] === "DRAW") return one(r.draw);
    if (parts[1] === "AWAY") return one(r.away);

    return null;
  }

  if (type === "DC") {
    const r = derive1x2(m);

    if (parts[1] === "1X") return one(r.home + r.draw);
    if (parts[1] === "12") return one(r.home + r.away);
    if (parts[1] === "X2") return one(r.draw + r.away);

    return null;
  }

  if (type === "DNB") {
    const r = derive1x2(m);

    if (parts[1] === "HOME") {
      return {
        ...one(r.home),
        push: r.draw,
        loss: r.away,
      };
    }

    if (parts[1] === "AWAY") {
      return {
        ...one(r.away),
        push: r.draw,
        loss: r.home,
      };
    }

    return null;
  }

  if (type === "OU") {
    const line = validLine(parts[1]);
    if (line === null) return null;

    const over = settleOverLine(totalGoals(m), line);

    if (parts[2] === "OVER") return over;
    if (parts[2] === "UNDER") return reverseSettlement(over);

    return null;
  }

  if (type === "BTTS") {
    const r = btts(m);

    if (parts[1] === "YES") return one(r.yes);
    if (parts[1] === "NO") return one(r.no);

    return null;
  }

  if (type === "AH") {
    const line = validLine(parts[1]);
    if (line === null) return null;

    const home = asianHandicap(m, line);

    if (parts[2] === "HOME") return home;
    if (parts[2] === "AWAY") return reverseSettlement(home);

    return null;
  }

  if (type === "EH") {
    const line = validLine(parts[1]);
    if (line === null) return null;

    let home = 0;
    let draw = 0;
    let away = 0;

    for (let h = 0; h < m.length; h++) {
      for (let a = 0; a < m[h]!.length; a++) {
        const diff = h + line - a;
        const p = m[h]![a]!;

        if (diff > 0) home += p;
        else if (diff === 0) draw += p;
        else away += p;
      }
    }

    if (parts[2] === "HOME") return one(home);
    if (parts[2] === "DRAW") return one(draw);
    if (parts[2] === "AWAY") return one(away);

    return null;
  }

  if (type === "TT") {
    const line = validLine(parts[2]);
    if (line === null) return null;

    const side =
      parts[1] === "HOME"
        ? "home"
        : parts[1] === "AWAY"
          ? "away"
          : null;

    if (!side) return null;

    const over = settleOverLine(teamGoals(m, side), line);

    if (parts[3] === "OVER") return over;
    if (parts[3] === "UNDER") return reverseSettlement(over);

    return null;
  }

  if (type === "CS") {
    const score = parts[1]?.split("-").map(Number);

    if (
      !score ||
      score.length !== 2 ||
      !score.every((v) => Number.isInteger(v) && v >= 0)
    ) {
      return null;
    }

    const [h, a] = score;
    return one(m[h!]?.[a!] ?? 0);
  }

  return null;
}

export function halfTimeMatrix(
  lambdaHome: number,
  lambdaAway: number,
  rho = 0,
  rate = defaultConfig.halfTimeRate,
): Matrix {
  if (!Number.isFinite(rate) || rate <= 0 || rate > 1) {
    throw new Error("Invalid half-time rate");
  }

  return scorelineMatrix(
    lambdaHome * rate,
    lambdaAway * rate,
    rho,
  );
}

export function deriveHalfTimeMarket(
  lambdaHome: number,
  lambdaAway: number,
  rho: number,
  key: string,
  rate = defaultConfig.halfTimeRate,
): MarketProb | null {
  const matrix = halfTimeMatrix(lambdaHome, lambdaAway, rho, rate);
  return deriveMarket(matrix, key.replace(/^HT:/, ""));
}

export function rescaleTo1x2(
  m: Matrix,
  target: { home: number; draw: number; away: number },
): Matrix {
  const values = [target.home, target.draw, target.away];

  if (
    values.some((p) => !Number.isFinite(p) || p < 0 || p > 1) ||
    Math.abs(values.reduce((a, b) => a + b, 0) - 1) > 1e-8
  ) {
    throw new Error("Invalid 1X2 target probabilities");
  }

  let current = m.map((row) => [...row]);
  const initial = derive1x2(current);

  if (
    (target.home > 0 && initial.home === 0) ||
    (target.draw > 0 && initial.draw === 0) ||
    (target.away > 0 && initial.away === 0)
  ) {
    throw new Error("Cannot rescale a matrix with missing outcomes");
  }

  for (let iter = 0; iter < 200; iter++) {
    const now = derive1x2(current);

    const factors = {
      home: now.home > 0 ? target.home / now.home : 0,
      draw: now.draw > 0 ? target.draw / now.draw : 0,
      away: now.away > 0 ? target.away / now.away : 0,
    };

    let sum = 0;

    current = current.map((row, h) =>
      row.map((p, a) => {
        const f =
          h > a
            ? factors.home
            : h === a
              ? factors.draw
              : factors.away;

        const v = p * f;
        sum += v;
        return v;
      }),
    );

    if (!Number.isFinite(sum) || sum <= 0) {
      throw new Error("Unable to rescale scoreline matrix");
    }

    current = current.map((row) => row.map((p) => p / sum));

    const after = derive1x2(current);

    if (
      Math.abs(after.home - target.home) < 1e-6 &&
      Math.abs(after.draw - target.draw) < 1e-6 &&
      Math.abs(after.away - target.away) < 1e-6
    ) {
      break;
    }
  }

  return current;
}