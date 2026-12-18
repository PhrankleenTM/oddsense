import { describe, expect, it } from "vitest";
import { fitDixonColes, type MatchResult } from "./ratings";

function synthetic(): MatchResult[] {
  const matches: MatchResult[] = [];
  const teams = ["strong", "mid", "weak", "ok"];
  let day = 0;
  for (let i = 0; i < 40; i++) {
    for (const [home, away] of [
      ["strong", "weak"],
      ["weak", "strong"],
      ["mid", "ok"],
      ["ok", "mid"],
    ] as const) {
      const strength: Record<string, number> = { strong: 2, mid: 1, ok: 1, weak: 0 };
      const hg = Math.max(0, Math.round(1 + strength[home]! - strength[away]! * 0.5));
      const ag = Math.max(0, Math.round(strength[away]! * 0.8));
      matches.push({
        date: new Date(2026, 0, 1 + day++),
        homeTeamId: home,
        awayTeamId: away,
        homeGoals: hg,
        awayGoals: ag,
      });
    }
  }
  return matches;
}

describe("fitDixonColes", () => {
  it("learns that the strong team attacks better", () => {
    const fit = fitDixonColes(synthetic());
    expect(fit.attack.strong!).toBeGreaterThan(fit.attack.weak!);
    expect(fit.matchesUsed).toBe(160);
    expect(fit.iterations).toBeGreaterThan(0);
    expect(Number.isFinite(fit.logLikelihood)).toBe(true);
  });

  it("constrains attacks to sum to zero", () => {
    const fit = fitDixonColes(synthetic());
    const sum = Object.values(fit.attack).reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(0, 8);
  });

  it("keeps rho in bounds", () => {
    const fit = fitDixonColes(synthetic());
    expect(fit.rho).toBeGreaterThanOrEqual(-0.2);
    expect(fit.rho).toBeLessThanOrEqual(0.2);
  });

  it("needs at least two matches", () => {
    expect(() => fitDixonColes([])).toThrow();
  });
});
