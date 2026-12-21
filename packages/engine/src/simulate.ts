import type { Matrix } from "./matrix";

export type Side = "home" | "away";

export interface SimEvent {
  minute: number;
  side: Side;
}

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function poisson(lambda: number, rng: () => number): number {
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= rng();
  } while (p > limit);
  return k - 1;
}

function goalTimes(lambda: number, rng: () => number): number[] {
  return Array.from({ length: poisson(lambda, rng) }, () => rng() * 90).sort((a, b) => a - b);
}

export function sampleScore(matrix: Matrix, rng: () => number): { home: number; away: number } {
  let r = rng();
  for (let h = 0; h < matrix.length; h++) {
    for (let a = 0; a < matrix[h]!.length; a++) {
      r -= matrix[h]![a]!;
      if (r <= 0) return { home: h, away: a };
    }
  }
  const last = matrix.length - 1;
  return { home: last, away: matrix[last]!.length - 1 };
}

export function simulateEventsFromMatrix(matrix: Matrix, rng: () => number): SimEvent[] {
  const { home, away } = sampleScore(matrix, rng);
  const events: SimEvent[] = [];
  for (let i = 0; i < home; i++) events.push({ minute: rng() * 90, side: "home" });
  for (let i = 0; i < away; i++) events.push({ minute: rng() * 90, side: "away" });
  return events.sort((a, b) => a.minute - b.minute);
}

export function simulateEvents(lambdaHome: number, lambdaAway: number, rng: () => number): SimEvent[] {
  const home = goalTimes(lambdaHome, rng).map((minute) => ({ minute, side: "home" as const }));
  const away = goalTimes(lambdaAway, rng).map((minute) => ({ minute, side: "away" as const }));
  return [...home, ...away].sort((a, b) => a.minute - b.minute);
}

export function simulateProbability(
  predicate: (events: SimEvent[]) => boolean,
  lambdaHome: number,
  lambdaAway: number,
  runs = 20000,
  seed = 42,
  matrix?: Matrix,
): number {
  const rng = mulberry32(seed);
  let hits = 0;
  for (let i = 0; i < runs; i++) {
    const events = matrix ? simulateEventsFromMatrix(matrix, rng) : simulateEvents(lambdaHome, lambdaAway, rng);
    if (predicate(events)) hits++;
  }
  return hits / runs;
}

export function everLed(events: SimEvent[], side: Side): boolean {
  let home = 0;
  let away = 0;
  for (const event of events) {
    if (event.side === "home") home++;
    else away++;
    if (side === "home" ? home > away : away > home) return true;
  }
  return false;
}

export function ledBy(events: SimEvent[], side: Side, margin: number): boolean {
  let home = 0;
  let away = 0;
  for (const event of events) {
    if (event.side === "home") home++;
    else away++;
    const diff = side === "home" ? home - away : away - home;
    if (diff >= margin) return true;
  }
  return false;
}

export function goalsBy(events: SimEvent[], minute: number): number {
  return events.filter((e) => e.minute <= minute).length;
}

export function scoreAt(events: SimEvent[], minute: number): { home: number; away: number } {
  let home = 0;
  let away = 0;
  for (const event of events) {
    if (event.minute > minute) break;
    if (event.side === "home") home++;
    else away++;
  }
  return { home, away };
}

export function deriveSimulatedMarket(
  lambdaHome: number,
  lambdaAway: number,
  key: string,
  runs = 20000,
  matrix?: Matrix,
): number | null {
  const parts = key.split(":");
  const side: Side | null = parts[1] === "HOME" ? "home" : parts[1] === "AWAY" ? "away" : null;

  if (parts[0] === "1UP") {
    if (!side) return null;
    return simulateProbability((events) => everLed(events, side), lambdaHome, lambdaAway, runs, 42, matrix);
  }

  if (parts[0] === "2UP") {
    if (!side) return null;
    return simulateProbability((events) => ledBy(events, side, 2), lambdaHome, lambdaAway, runs, 42, matrix);
  }

  if (parts[0] === "HTUP" && parts[1] === "1X2") {
    if (!side) return null;
    return simulateProbability((events) => {
      const score = scoreAt(events, 45);
      return side === "home" ? score.home > score.away : score.away > score.home;
    }, lambdaHome, lambdaAway, runs, 42, matrix);
  }

  if (parts[0] === "EG") {
    const minute = Number(parts[1]);
    const line = Number(parts[2]);
    const over = parts[3] === "OVER";
    if (!Number.isFinite(minute) || !Number.isFinite(line)) return null;
    return simulateProbability((events) => {
      const goals = goalsBy(events, minute);
      return over ? goals > line : goals <= line;
    }, lambdaHome, lambdaAway, runs, 42, matrix);
  }

  return null;
}
