import type { Matrix } from "./matrix";

export type ScorePredicate = (home: number, away: number) => boolean;

export interface MarketSpec {
  key: string;
  label: string;
  predicate: ScorePredicate;
}

const registry = new Map<string, MarketSpec>();

export function registerMarket(spec: MarketSpec): void {
  registry.set(spec.key, spec);
}

export function listMarketSpecs(): MarketSpec[] {
  return [...registry.values()];
}

export function probabilityOf(matrix: Matrix, predicate: ScorePredicate): number {
  let total = 0;
  for (let h = 0; h < matrix.length; h++) {
    for (let a = 0; a < matrix[h]!.length; a++) {
      if (predicate(h, a)) total += matrix[h]![a]!;
    }
  }
  return total;
}

function number(value: string | undefined): number | null {
  if (value === undefined || value === "") return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

export function specFor(key: string): ScorePredicate | null {
  if (key.startsWith("HT:")) return null;

  if (key.startsWith("COMBO:")) {
    const parts = key.slice("COMBO:".length).split("|");
    const predicates = parts.map(specFor);
    if (predicates.some((p) => !p)) return null;
    return (h, a) => predicates.every((p) => p!(h, a));
  }

  const exact = registry.get(key);
  if (exact) return exact.predicate;

  const parts = key.split(":");

  if (parts[0] === "OE") {
    if (parts[1] === "ODD") return (h, a) => (h + a) % 2 === 1;
    if (parts[1] === "EVEN") return (h, a) => (h + a) % 2 === 0;
  }

  if (parts[0] === "WM") {
    if (parts[1] === "DRAW") return (h, a) => h === a;
    const n = number(parts[2]);
    if (n !== null && parts[1] === "HOME") return (h, a) => h - a === n;
    if (n !== null && parts[1] === "AWAY") return (h, a) => a - h === n;
  }

  if (parts[0] === "EG") {
    const n = number(parts[1]);
    if (n !== null) return (h, a) => h + a === n;
  }

  if (parts[0] === "GRANGE") {
    const [min, max] = (parts[1] ?? "").split("-").map(Number);
    if (Number.isFinite(min) && Number.isFinite(max)) return (h, a) => h + a >= min! && h + a <= max!;
  }

  if (parts[0] === "CSH") {
    if (parts[1] === "YES") return (_h, a) => a === 0;
    if (parts[1] === "NO") return (_h, a) => a > 0;
  }

  if (parts[0] === "CSA") {
    if (parts[1] === "YES") return (h) => h === 0;
    if (parts[1] === "NO") return (h) => h > 0;
  }

  if (parts[0] === "TS") {
    const side = parts[1];
    if (parts[2] === "YES") return side === "HOME" ? (h) => h > 0 : (_h, a) => a > 0;
    if (parts[2] === "NO") return side === "HOME" ? (h) => h === 0 : (_h, a) => a === 0;
  }

  if (parts[0] === "BOTHSCORE") {
    if (parts[1] === "YES") return (h, a) => h > 0 && a > 0;
    if (parts[1] === "NO") return (h, a) => h === 0 || a === 0;
  }

  if (parts[0] === "EXACT") {
    const h = number(parts[1]);
    const a = number(parts[2]);
    if (h !== null && a !== null) return (gh, ga) => gh === h && ga === a;
  }

  return null;
}

export function deriveSpecProbability(matrix: Matrix, key: string): number | null {
  const predicate = specFor(key);
  return predicate ? probabilityOf(matrix, predicate) : null;
}
