import { defaultConfig } from "./config";

export type Matrix = number[][];

export interface MarketProb {
  win: number;
  push: number;
  loss: number;
}

function factorial(k: number): number {
  let out = 1;
  for (let i = 2; i <= k; i++) out *= i;
  return out;
}

export function poissonPmf(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  return Math.exp(-lambda) * Math.pow(lambda, k) / factorial(k);
}

export function tau(x: number, y: number, lh: number, la: number, rho: number): number {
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
  if (sum <= 0) throw new Error("Empty scoreline matrix");
  for (let h = 0; h <= maxGoals; h++) {
    for (let a = 0; a <= maxGoals; a++) {
      m[h]![a] = m[h]![a]! / sum;
    }
  }
  return m;
}

export function derive1x2(m: Matrix): { home: number; draw: number; away: number } {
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

export function teamGoals(m: Matrix, side: "home" | "away"): number[] {
  const out: number[] = [];
  if (side === "home") {
    for (let h = 0; h < m.length; h++) {
      for (let a = 0; a < m[h]!.length; a++) out[h] = (out[h] ?? 0) + m[h]![a]!;
    }
  } else {
    for (let h = 0; h < m.length; h++) {
      for (let a = 0; a < m[h]!.length; a++) out[a] = (out[a] ?? 0) + m[h]![a]!;
    }
  }
  return out.map((p) => p ?? 0);
}

export function btts(m: Matrix): { yes: number; no: number } {
  let yes = 0;
  for (let h = 1; h < m.length; h++) {
    for (let a = 1; a < m[h]!.length; a++) yes += m[h]![a]!;
  }
  return { yes, no: 1 - yes };
}

function overProbability(m: Matrix, line: number): number {
  const dist = totalGoals(m);
  let over = 0;
  for (let goals = 0; goals < dist.length; goals++) {
    if (goals > line) over += dist[goals]!;
  }
  return over;
}

function teamOverProbability(m: Matrix, side: "home" | "away", line: number): number {
  const dist = teamGoals(m, side);
  let over = 0;
  for (let goals = 0; goals < dist.length; goals++) {
    if (goals > line) over += dist[goals]!;
  }
  return over;
}

function asianHandicap(m: Matrix, line: number): MarketProb {
  const parts = Math.abs(line % 0.5) === 0.25 ? [line - 0.25, line + 0.25] : [line];
  let win = 0;
  let push = 0;
  let loss = 0;
  for (const part of parts) {
    for (let h = 0; h < m.length; h++) {
      for (let a = 0; a < m[h]!.length; a++) {
        const margin = h - a + part;
        const p = m[h]![a]! / parts.length;
        if (margin > 0) win += p;
        else if (margin === 0) push += p;
        else loss += p;
      }
    }
  }
  return { win, push, loss };
}

export function deriveMarket(m: Matrix, key: string): MarketProb | null {
  const parts = key.split(":");
  const type = parts[0];

  const one = (p: number): MarketProb => ({ win: p, push: 0, loss: 1 - p });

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
    if (parts[1] === "HOME") return one(r.home / (r.home + r.away));
    if (parts[1] === "AWAY") return one(r.away / (r.home + r.away));
    return null;
  }

  if (type === "OU") {
    const line = Number(parts[1]);
    const over = overProbability(m, line);
    if (parts[2] === "OVER") return one(over);
    if (parts[2] === "UNDER") return one(1 - over);
    return null;
  }

  if (type === "BTTS") {
    const r = btts(m);
    if (parts[1] === "YES") return one(r.yes);
    if (parts[1] === "NO") return one(r.no);
    return null;
  }

  if (type === "AH") {
    const line = Number(parts[1]);
    if (parts[2] === "HOME") return asianHandicap(m, line);
    if (parts[2] === "AWAY") return asianHandicap(m, -line);
    return null;
  }

  if (type === "EH") {
    const line = Number(parts[1]);
    let home = 0;
    let draw = 0;
    let away = 0;
    for (let h = 0; h < m.length; h++) {
      for (let a = 0; a < m[h]!.length; a++) {
        const diff = h + line - a;
        if (diff > 0) home += m[h]![a]!;
        else if (diff === 0) draw += m[h]![a]!;
        else away += m[h]![a]!;
      }
    }
    if (parts[2] === "HOME") return one(home);
    if (parts[2] === "DRAW") return one(draw);
    if (parts[2] === "AWAY") return one(away);
    return null;
  }

  if (type === "TT") {
    const line = Number(parts[2]);
    const side = parts[1] === "HOME" ? "home" : "away";
    const over = teamOverProbability(m, side, line);
    if (parts[3] === "OVER") return one(over);
    if (parts[3] === "UNDER") return one(1 - over);
    return null;
  }

  if (type === "CS") {
    const [h, a] = parts[1]!.split("-").map(Number);
    const p = m[h!]?.[a!] ?? 0;
    return one(p);
  }

  return null;
}

export function halfTimeMatrix(lambdaHome: number, lambdaAway: number, rho = 0, rate = defaultConfig.halfTimeRate): Matrix {
  return scorelineMatrix(lambdaHome * rate, lambdaAway * rate, rho);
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

export function rescaleTo1x2(m: Matrix, target: { home: number; draw: number; away: number }): Matrix {
  let current = m.map((row) => [...row]);
  for (let iter = 0; iter < 200; iter++) {
    const now = derive1x2(current);
    const factors = {
      home: now.home > 0 ? target.home / now.home : 1,
      draw: now.draw > 0 ? target.draw / now.draw : 1,
      away: now.away > 0 ? target.away / now.away : 1,
    };
    let sum = 0;
    current = current.map((row, h) =>
      row.map((p, a) => {
        const f = h > a ? factors.home : h === a ? factors.draw : factors.away;
        const v = p * f;
        sum += v;
        return v;
      }),
    );
    for (let h = 0; h < current.length; h++) {
      for (let a = 0; a < current[h]!.length; a++) current[h]![a] = current[h]![a]! / sum;
    }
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
