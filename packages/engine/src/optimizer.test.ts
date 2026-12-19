import { describe, expect, it } from "vitest";
import { optimizeCut, type OptimizerLeg } from "./optimizer";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function randomLegs(n: number, seed: number): OptimizerLeg[] {
  const rand = rng(seed);
  return Array.from({ length: n }, (_, i) => ({
    id: `leg-${i}`,
    p: Number((0.35 + rand() * 0.6).toFixed(4)),
    odds: Number((1.1 + rand() * 2.5).toFixed(2)),
    kickoff: `2026-12-19T${String(10 + (i % 10)).padStart(2, "0")}:00:00Z`,
    leagueId: `league-${i % 3}`,
  }));
}

function bruteForce(legs: OptimizerLeg[], targetMin: number, targetMax?: number) {
  let best = { joint: 0, odds: 0, ids: [] as string[] };
  const n = legs.length;
  for (let mask = 0; mask < 1 << n; mask++) {
    let joint = 1;
    let odds = 1;
    const ids: string[] = [];
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i)) {
        joint *= legs[i]!.p;
        odds *= legs[i]!.odds;
        ids.push(legs[i]!.id);
      }
    }
    if (odds < targetMin) continue;
    if (targetMax !== undefined && odds > targetMax) continue;
    if (joint > best.joint) best = { joint, odds, ids };
  }
  return best;
}

describe("optimizeCut", () => {
  it("matches brute force on random small slips", () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const legs = randomLegs(12, seed);
      const target = 20;
      const result = optimizeCut(legs, { targetMin: target });
      const optimal = bruteForce(legs, target);
      expect(result.reachedTarget).toBe(true);
      expect(result.jointProbability).toBeGreaterThanOrEqual(optimal.joint * (1 - 1e-6));
    }
  });

  it("respects a target ceiling", () => {
    const legs = randomLegs(10, 7);
    const result = optimizeCut(legs, { targetMin: 10, targetMax: 25 });
    expect(result.totalOdds).toBeGreaterThanOrEqual(10);
    expect(result.totalOdds).toBeLessThanOrEqual(25);
  });

  it("is deterministic", () => {
    const legs = randomLegs(14, 9);
    const a = optimizeCut(legs, { targetMin: 15 });
    const b = optimizeCut(legs, { targetMin: 15 });
    expect(a).toEqual(b);
  });

  it("honours locks and exclusions", () => {
    const legs = randomLegs(10, 11);
    const result = optimizeCut(legs, {
      targetMin: 5,
      lockLegIds: [legs[0]!.id],
      excludeLegIds: [legs[1]!.id],
    });
    expect(result.kept.some((l) => l.legId === legs[0]!.id)).toBe(true);
    expect(result.kept.some((l) => l.legId === legs[1]!.id)).toBe(false);
    expect(result.dropped.find((l) => l.legId === legs[1]!.id)?.reason).toBe("EXCLUDED");
  });

  it("honours leg count limits", () => {
    const legs = randomLegs(12, 13);
    const result = optimizeCut(legs, { targetMin: 3, minLegs: 4, maxLegs: 6 });
    expect(result.kept.length).toBeGreaterThanOrEqual(4);
    expect(result.kept.length).toBeLessThanOrEqual(6);
  });

  it("returns the whole slip when the target is above it", () => {
    const legs = randomLegs(5, 15);
    const result = optimizeCut(legs, { targetMin: 100000 });
    expect(result.notes).toContain("TARGET_ABOVE_SLIP");
    expect(result.kept.length).toBe(5);
    expect(result.reachedTarget).toBe(false);
  });

  it("skips finished legs and reports why", () => {
    const legs = randomLegs(6, 17);
    legs[2] = { ...legs[2]!, status: "FINISHED" };
    const result = optimizeCut(legs, { targetMin: 2 });
    expect(result.kept.some((l) => l.legId === legs[2]!.id)).toBe(false);
    expect(result.dropped.find((l) => l.legId === legs[2]!.id)?.reason).toBe("FINISHED");
  });

  it("builds a frontier that reaches the full slip", () => {
    const legs = randomLegs(10, 23);
    const full = legs.reduce((acc, l) => acc * l.odds, 1);
    const result = optimizeCut(legs, { targetMin: 2, frontierPoints: 30 });
    const highest = Math.max(...result.frontier.map((p) => p.totalOdds));
    expect(highest).toBeGreaterThan(full * 0.99);
  });

  it("builds a frontier", () => {
    const legs = randomLegs(12, 19);
    const result = optimizeCut(legs, { targetMin: 5, frontierPoints: 20 });
    expect(result.frontier.length).toBeGreaterThan(1);
    for (const point of result.frontier) {
      expect(point.legIds.length).toBeGreaterThan(0);
      expect(point.jointProbability).toBeGreaterThan(0);
    }
  });
});
