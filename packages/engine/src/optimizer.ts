import type { CutMode, Grade, Verdict } from "@oddsense/shared";

export interface OptimizerLeg {
  id: string;
  p: number;
  odds: number;
  verdict?: Verdict;
  grade?: Grade;
  leagueId?: string;
  kickoff?: string;
  status?: "UPCOMING" | "STARTED" | "FINISHED" | "UNANALYSABLE";
}

export interface OptimizerOptions {
  targetMin: number;
  targetMax?: number;
  mode?: CutMode;
  minLegs?: number;
  maxLegs?: number;
  lockLegIds?: string[];
  excludeLegIds?: string[];
  maxPerLeague?: number;
  frontierPoints?: number;
}

export interface KeptLeg {
  legId: string;
  p: number;
  odds: number;
  verdict?: Verdict;
}

export interface DroppedLeg {
  legId: string;
  p: number;
  odds: number;
  reason: "LOWEST_PROBABILITY" | "ODDS_NOT_NEEDED" | "EXCLUDED" | "UNANALYSABLE" | "STARTED" | "FINISHED";
}

export interface FrontierPoint {
  totalOdds: number;
  jointProbability: number;
  legIds: string[];
}

export interface CutResult {
  mode: CutMode;
  targetMin: number;
  targetMax?: number;
  kept: KeptLeg[];
  dropped: DroppedLeg[];
  totalOdds: number;
  jointProbability: number;
  original: { totalOdds: number; jointProbability: number; legCount: number };
  lift: number;
  reachedTarget: boolean;
  notes: string[];
  frontier: FrontierPoint[];
}

const RESOLUTION = 0.005;

interface Node {
  leg: number;
  prev: Node | null;
  count: number;
}

interface State {
  value: number;
  node: Node | null;
}

function costOf(leg: OptimizerLeg, mode: CutMode): number {
  const base = Math.log(leg.p);
  if (mode === "BALANCED") {
    const maybePenalty = leg.verdict === "MAYBE" ? 0.15 : 0;
    const gradePenalty = leg.grade === "C" ? 0.1 : 0;
    return base - maybePenalty - gradePenalty;
  }
  if (mode === "VALUE") {
    return base + 0.5 * Math.log(Math.max(leg.p * leg.odds, 0.5));
  }
  return base;
}

function chainToLegs(node: Node | null): number[] {
  const out: number[] = [];
  let current = node;
  while (current) {
    out.push(current.leg);
    current = current.prev;
  }
  return out.reverse();
}

function tieKey(legs: OptimizerLeg[], indices: number[]): (string | number)[] {
  const ordered = [...indices].sort((a, b) => {
    const la = legs[a]!;
    const lb = legs[b]!;
    const ka = la.kickoff ?? "";
    const kb = lb.kickoff ?? "";
    if (ka !== kb) return ka < kb ? -1 : 1;
    if (la.p !== lb.p) return lb.p - la.p;
    return la.id < lb.id ? -1 : la.id > lb.id ? 1 : 0;
  });
  return ordered.map((i) => legs[i]!.id);
}

function better(
  legs: OptimizerLeg[],
  candidateValue: number,
  candidateNode: Node | null,
  current: State | null | undefined,
): boolean {
  if (!current) return true;
  if (candidateValue > current.value + 1e-12) return true;
  if (candidateValue < current.value - 1e-12) return false;
  const a = tieKey(legs, chainToLegs(candidateNode));
  const b = tieKey(legs, chainToLegs(current.node));
  return a.join("|") < b.join("|");
}

interface Prepared {
  legs: OptimizerLeg[];
  weights: number[];
  costs: number[];
  excluded: Set<number>;
  locked: number[];
}

function prepare(all: OptimizerLeg[], options: OptimizerOptions): Prepared {
  const mode = options.mode ?? "SAFEST";
  const excluded = new Set<number>();
  const lockIds = new Set(options.lockLegIds ?? []);
  const excludeIds = new Set(options.excludeLegIds ?? []);

  all.forEach((leg, i) => {
    if (excludeIds.has(leg.id)) excluded.add(i);
    else if (leg.status === "STARTED" || leg.status === "FINISHED" || leg.status === "UNANALYSABLE") excluded.add(i);
    else if (mode === "VALUE" && leg.p < 0.6) excluded.add(i);
  });

  const locked = all.map((leg, i) => (lockIds.has(leg.id) && !excluded.has(i) ? i : -1)).filter((i) => i >= 0);
  const usable = all.map((leg, i) => ({ leg, i })).filter(({ i }) => !excluded.has(i) && !locked.includes(i));

  return {
    legs: usable.map((u) => u.leg),
    weights: usable.map((u) => Math.max(0, Math.round(Math.log(u.leg.odds) / RESOLUTION))),
    costs: usable.map((u) => costOf(u.leg, mode)),
    excluded,
    locked,
  };
}

interface Solved {
  states: (State | null)[];
  totalWeight: number;
}

function solve(prepared: Prepared, maxWeight: number, minLegs?: number, maxLegs?: number): Solved {
  const n = prepared.legs.length;
  const countDim = minLegs !== undefined || maxLegs !== undefined;
  const kMax = maxLegs ?? n;

  if (!countDim) {
    const dp: (State | null)[] = new Array(maxWeight + 1).fill(null);
    dp[0] = { value: 0, node: null };
    for (let i = 0; i < n; i++) {
      const w = prepared.weights[i]!;
      const c = prepared.costs[i]!;
      for (let j = maxWeight; j >= w; j--) {
        const prev = dp[j - w];
        if (!prev) continue;
        const value = prev.value + c;
        const node: Node = { leg: i, prev: prev.node, count: (prev.node?.count ?? 0) + 1 };
        if (better(prepared.legs, value, node, dp[j])) dp[j] = { value, node };
      }
    }
    return { states: dp, totalWeight: maxWeight };
  }

  const dp: (State | null)[][] = Array.from({ length: maxWeight + 1 }, () => new Array(kMax + 1).fill(null));
  dp[0]![0] = { value: 0, node: null };
  for (let i = 0; i < n; i++) {
    const w = prepared.weights[i]!;
    const c = prepared.costs[i]!;
    for (let j = maxWeight; j >= w; j--) {
      for (let k = Math.min(i + 1, kMax); k >= 1; k--) {
        const prev = dp[j - w]?.[k - 1];
        if (!prev) continue;
        const value = prev.value + c;
        const node: Node = { leg: i, prev: prev.node, count: k };
        if (better(prepared.legs, value, node, dp[j]![k])) dp[j]![k] = { value, node };
      }
    }
  }
  const flat: (State | null)[] = new Array(maxWeight + 1).fill(null);
  const kMin = minLegs ?? 0;
  for (let j = 0; j <= maxWeight; j++) {
    for (let k = kMin; k <= kMax; k++) {
      const s = dp[j]![k];
      if (s && better(prepared.legs, s.value, s.node, flat[j])) flat[j] = s;
    }
  }
  return { states: flat, totalWeight: maxWeight };
}

function bestAtOrAbove(
  states: (State | null)[],
  minBucket: number,
  maxBucket: number,
): { bucket: number; state: State } | null {
  let best: { bucket: number; state: State } | null = null;
  for (let j = minBucket; j <= maxBucket; j++) {
    const s = states[j];
    if (!s) continue;
    if (!best || s.value > best.state.value + 1e-12) best = { bucket: j, state: s };
  }
  return best;
}

function exactOdds(legs: OptimizerLeg[]): number {
  return legs.reduce((acc, l) => acc * l.odds, 1);
}

function exactJoint(legs: OptimizerLeg[]): number {
  return legs.reduce((acc, l) => acc * l.p, 1);
}

export function optimizeCut(allLegs: OptimizerLeg[], options: OptimizerOptions): CutResult {
  const mode = options.mode ?? "SAFEST";
  const notes: string[] = [];
  const prepared = prepare(allLegs, options);
  const lockLegs = prepared.locked.map((i) => allLegs[i]!);
  const lockedWeight = prepared.locked.reduce((acc, i) => acc + Math.round(Math.log(allLegs[i]!.odds) / RESOLUTION), 0);
  const lockedCost = prepared.locked.reduce((acc, i) => acc + costOf(allLegs[i]!, mode), 0);

  const totalWeight = prepared.weights.reduce((a, b) => a + b, lockedWeight);
  const targetBucket = Math.max(0, Math.ceil(Math.log(options.targetMin) / RESOLUTION) - lockedWeight);
  const maxBucket = options.targetMax
    ? Math.floor(Math.log(options.targetMax) / RESOLUTION) - lockedWeight
    : totalWeight - lockedWeight;

  const originalLegs = allLegs.filter((l) => l.status !== "FINISHED");
  const original = {
    totalOdds: originalLegs.reduce((acc, l) => acc * l.odds, 1),
    jointProbability: originalLegs.reduce((acc, l) => acc * l.p, 1),
    legCount: originalLegs.length,
  };

  const solved = solve(prepared, Math.max(totalWeight - lockedWeight, 0), options.minLegs, options.maxLegs);

  const reachableLegs = allLegs.filter((_, i) => !prepared.excluded.has(i));
  const maxReachable = exactOdds(reachableLegs);
  if (options.targetMin > maxReachable) {
    notes.push("TARGET_ABOVE_SLIP");
    return buildResult(allLegs, prepared, options, mode, reachableLegs, maxReachable, exactJoint(reachableLegs), original, false, notes, solved);
  }

  if (options.minLegs !== undefined && reachableLegs.length < options.minLegs) {
    notes.push("FEWER_LEGS_THAN_MIN");
  }

  const best = bestAtOrAbove(solved.states, Math.max(0, targetBucket), Math.min(maxBucket, solved.totalWeight));

  if (!best) {
    notes.push("NO_SUBSET_REACHES_TARGET");
    const fallback = bestAtOrAbove(solved.states, 0, solved.totalWeight);
    const indices = fallback ? chainToLegs(fallback.state.node) : [];
    const keptIndices = [...prepared.locked, ...indices];
    const keptLegs = keptIndices.map((i) => allLegs[i]!);
    const totalOdds = keptLegs.reduce((acc, l) => acc * l.odds, 1);
    const joint = keptLegs.reduce((acc, l) => acc * l.p, 1);
    return buildResult(allLegs, prepared, options, mode, keptLegs, totalOdds, joint, original, false, notes, solved);
  }

  const chosen = chainToLegs(best.state.node);
  let keptIndices = [...prepared.locked, ...chosen];
  let keptLegs = keptIndices.map((i) => allLegs[i]!);
  let totalOdds = keptLegs.reduce((acc, l) => acc * l.odds, 1);

  if (totalOdds < options.targetMin) {
    const next = bestAtOrAbove(solved.states, best.bucket + 1, solved.totalWeight);
    if (next) {
      keptIndices = [...prepared.locked, ...chainToLegs(next.state.node)];
      keptLegs = keptIndices.map((i) => allLegs[i]!);
      totalOdds = keptLegs.reduce((acc, l) => acc * l.odds, 1);
    }
  }

  if (options.maxPerLeague) {
    const counts = new Map<string, number>();
    for (const leg of keptLegs) {
      const key = leg.leagueId ?? "unknown";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const over = [...counts.entries()].filter(([, n]) => n > options.maxPerLeague!);
    if (over.length > 0) {
      notes.push("LEAGUE_LIMIT_REPAIRED");
      const dropIds = new Set<string>();
      for (const [league, n] of over) {
        const inLeague = keptLegs.filter((l) => (l.leagueId ?? "unknown") === league).sort((a, b) => a.p - b.p);
        for (const leg of inLeague.slice(0, n - options.maxPerLeague!)) dropIds.add(leg.id);
      }
      if (dropIds.size > 0) {
        const rerun = optimizeCut(allLegs.filter((l) => !dropIds.has(l.id)), { ...options, maxPerLeague: undefined });
        notes.push(...rerun.notes);
        return { ...rerun, notes };
      }
    }
  }

  return buildResult(allLegs, prepared, options, mode, keptLegs, totalOdds, exactJoint(keptLegs), original, totalOdds >= options.targetMin, notes, solved);
}

function buildResult(
  allLegs: OptimizerLeg[],
  prepared: Prepared,
  options: OptimizerOptions,
  mode: CutMode,
  keptLegs: OptimizerLeg[],
  totalOdds: number,
  jointProbability: number,
  original: CutResult["original"],
  reachedTarget: boolean,
  notes: string[],
  solved: Solved,
): CutResult {
  const keptIds = new Set(keptLegs.map((l) => l.id));
  const dropped: DroppedLeg[] = [];
  for (const leg of allLegs) {
    if (keptIds.has(leg.id)) continue;
    let reason: DroppedLeg["reason"] = "LOWEST_PROBABILITY";
    if (leg.status === "STARTED") reason = "STARTED";
    else if (leg.status === "FINISHED") reason = "FINISHED";
    else if (leg.status === "UNANALYSABLE") reason = "UNANALYSABLE";
    else if (options.excludeLegIds?.includes(leg.id)) reason = "EXCLUDED";
    else if (leg.p >= 0.5) reason = "ODDS_NOT_NEEDED";
    dropped.push({ legId: leg.id, p: leg.p, odds: leg.odds, reason });
  }

  const frontier = buildFrontier(allLegs, prepared, solved, options);

  return {
    mode,
    targetMin: options.targetMin,
    targetMax: options.targetMax,
    kept: keptLegs.map((l) => ({ legId: l.id, p: l.p, odds: l.odds, verdict: l.verdict })),
    dropped,
    totalOdds,
    jointProbability,
    original,
    lift: original.jointProbability > 0 ? jointProbability / original.jointProbability : 0,
    reachedTarget,
    notes,
    frontier,
  };
}

function buildFrontier(allLegs: OptimizerLeg[], prepared: Prepared, solved: Solved, options: OptimizerOptions): FrontierPoint[] {
  const points = options.frontierPoints ?? 60;
  const minOdds = Math.min(...allLegs.filter((l) => l.status !== "FINISHED").map((l) => l.odds), 1.01);
  const fullOdds = allLegs.filter((l) => l.status !== "FINISHED").reduce((acc, l) => acc * l.odds, 1);
  const maxOdds = Math.max(fullOdds, minOdds * 2);
  const out: FrontierPoint[] = [];

  for (let i = 0; i < points; i++) {
    const t = points === 1 ? 0 : i / (points - 1);
    const target = minOdds * Math.pow(maxOdds / minOdds, t);
    const bucket = Math.min(solved.totalWeight, Math.max(0, Math.ceil(Math.log(target) / RESOLUTION)));
    const best = bestAtOrAbove(solved.states, bucket, solved.totalWeight);
    if (!best) continue;
    const indices = chainToLegs(best.state.node);
    const legIds = indices.map((idx) => prepared.legs[idx]!.id);
    const legs = legIds.map((id) => allLegs.find((l) => l.id === id)!);
    out.push({
      totalOdds: legs.reduce((acc, l) => acc * l.odds, 1),
      jointProbability: legs.reduce((acc, l) => acc * l.p, 1),
      legIds,
    });
  }

  const deduped = new Map<string, FrontierPoint>();
  for (const point of out) deduped.set(point.legIds.join(","), point);
  return [...deduped.values()];
}
