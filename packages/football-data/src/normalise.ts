const DROP_TOKENS = new Set([
  "fc", "sc", "afc", "cf", "ac", "as", "ss", "us", "sk", "fk", "bk", "if", "cd", "ud", "rc", "ca", "club", "de",
]);

const EXPAND: Record<string, string> = {
  utd: "united",
  man: "manchester",
  st: "saint",
};

const YOUTH = new Set(["u19", "u21", "u23"]);
const WOMEN = new Set(["w", "women", "woman", "ladies"]);
const RESERVE = new Set(["ii", "b", "reserve", "reserves"]);

export interface TeamNameParts {
  base: string;
  youth: string[];
  women: boolean;
  reserve: boolean;
}

export function normaliseTeamName(name: string): TeamNameParts {
  const tokens = name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((t) => EXPAND[t] ?? t)
    .filter((t) => !DROP_TOKENS.has(t));

  const youth = tokens.filter((t) => YOUTH.has(t)).sort();
  const women = tokens.some((t) => WOMEN.has(t));
  const reserve = tokens.some((t) => RESERVE.has(t));
  const base = tokens.filter((t) => !YOUTH.has(t) && !WOMEN.has(t) && !RESERVE.has(t)).join(" ");

  return { base, youth, women, reserve };
}

export function baseName(name: string): string {
  return normaliseTeamName(name).base;
}

export function markersMatch(a: TeamNameParts, b: TeamNameParts): boolean {
  return (
    a.women === b.women &&
    a.reserve === b.reserve &&
    a.youth.length === b.youth.length &&
    a.youth.every((t, i) => t === b.youth[i])
  );
}

function trigrams(value: string): Set<string> {
  const padded = `  ${value} `;
  const out = new Set<string>();
  for (let i = 0; i < padded.length - 2; i++) out.add(padded.slice(i, i + 3));
  return out;
}

export function trigramSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const ta = trigrams(a);
  const tb = trigrams(b);
  let shared = 0;
  for (const t of ta) if (tb.has(t)) shared++;
  return (2 * shared) / (ta.size + tb.size);
}

export function tokenSetRatio(a: string, b: string): number {
  const ta = new Set(a.split(" ").filter(Boolean));
  const tb = new Set(b.split(" ").filter(Boolean));
  if (ta.size === 0 || tb.size === 0) return 0;
  const shared = [...ta].filter((t) => tb.has(t));
  const onlyA = [...ta].filter((t) => !tb.has(t));
  const onlyB = [...tb].filter((t) => !ta.has(t));
  const sorted = (x: string[], y: string[]) => [...x, ...y].sort().join(" ");
  const a1 = sorted(shared, onlyA);
  const b1 = sorted(shared, onlyB);
  const jaccard = shared.length / (ta.size + tb.size - shared.length);
  const containment = shared.length / Math.min(ta.size, tb.size);
  return Math.max(jaccard, containment, trigramSimilarity(a1, b1));
}

export function nameSimilarity(a: string, b: string): number {
  const pa = normaliseTeamName(a);
  const pb = normaliseTeamName(b);
  if (!markersMatch(pa, pb)) return 0;
  return Math.max(trigramSimilarity(pa.base, pb.base), tokenSetRatio(pa.base, pb.base));
}

export function leagueSimilarity(a: string | undefined, b: string | undefined): number {
  if (!a || !b) return 0.5;
  return tokenSetRatio(a.toLowerCase(), b.toLowerCase());
}
