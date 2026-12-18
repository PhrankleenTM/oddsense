import { baseName, leagueSimilarity, nameSimilarity } from "./normalise";

export interface LegInput {
  home: string;
  away: string;
  league?: string;
  kickoffUtc: string;
}

export interface FixtureCandidate {
  id: string;
  home: string;
  away: string;
  league?: string;
  kickoffAt: string;
}

export interface MatchOutcome {
  fixtureId: string;
  confidence: number;
  method: "exact" | "alias" | "fuzzy";
  swapped: boolean;
}

const WINDOW_MS = 20 * 60 * 1000;
const WIDE_WINDOW_MS = 3 * 60 * 60 * 1000;

function within(leg: LegInput, candidate: FixtureCandidate, windowMs: number): boolean {
  const a = new Date(leg.kickoffUtc).getTime();
  const b = new Date(candidate.kickoffAt).getTime();
  if (!Number.isFinite(a) || !Number.isFinite(b)) return true;
  return Math.abs(a - b) <= windowMs;
}

function score(leg: LegInput, candidate: FixtureCandidate, swapped: boolean, aliases: Map<string, string>) {
  const legHome = aliases.get(baseName(leg.home)) ?? leg.home;
  const legAway = aliases.get(baseName(leg.away)) ?? leg.away;
  const home = swapped ? legAway : legHome;
  const away = swapped ? legHome : legAway;
  return (
    0.45 * nameSimilarity(home, candidate.home) +
    0.45 * nameSimilarity(away, candidate.away) +
    0.1 * leagueSimilarity(leg.league, candidate.league)
  );
}

export function matchFixture(
  leg: LegInput,
  candidates: FixtureCandidate[],
  aliases: Map<string, string> = new Map(),
): MatchOutcome | null {
  if (!leg.home || !leg.away) return null;

  let pool = candidates.filter((c) => within(leg, c, WINDOW_MS));
  if (pool.length === 0) pool = candidates.filter((c) => within(leg, c, WIDE_WINDOW_MS));
  if (pool.length === 0) return null;

  const legHome = baseName(leg.home);
  const legAway = baseName(leg.away);
  const aliasHit =
    aliases.has(legHome) || aliases.has(legAway) || aliases.has(baseName(leg.home)) || aliases.has(baseName(leg.away));

  let best: { candidate: FixtureCandidate; confidence: number; swapped: boolean } | null = null;

  for (const candidate of pool) {
    const straight = score(leg, candidate, false, aliases);
    const swappedScore = score(leg, candidate, true, aliases);
    const swapped = swappedScore > straight + 0.1;
    const confidence = swapped ? swappedScore : straight;
    if (!best || confidence > best.confidence) {
      best = { candidate, confidence, swapped };
    }
  }

  if (!best || best.confidence < 0.6) return null;

  const exact =
    baseName(leg.home) === baseName(best.candidate.home) && baseName(leg.away) === baseName(best.candidate.away);

  return {
    fixtureId: best.candidate.id,
    confidence: Number(best.confidence.toFixed(3)),
    method: aliasHit ? "alias" : exact ? "exact" : "fuzzy",
    swapped: best.swapped,
  };
}

export function confidenceBand(confidence: number): "accept" | "check" | "unmatched" {
  if (confidence >= 0.85) return "accept";
  if (confidence >= 0.6) return "check";
  return "unmatched";
}
