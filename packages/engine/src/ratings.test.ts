import { defaultConfig } from "./config";
import { describe, expect, it } from "vitest";
import { fitDixonColes, type MatchResult } from "./ratings";

function synthetic(): MatchResult[] {
  const matches: MatchResult[] = [];

  const teams = ["strong", "mid", "weak", "ok"];

  const attack: Record<string, number> = {
    strong: 1.4,
    mid: 0.5,
    ok: 0,
    weak: -0.5,
  };

  const defence: Record<string, number> = {
    strong: -0.8,
    mid: -0.3,
    ok: 0.2,
    weak: 0.9,
  };

  let day = 0;

  for (let i = 0; i < 60; i++) {
    for (const home of teams) {
      for (const away of teams) {
        if (home === away) continue;

        const homeRate = Math.exp(
          0.25 + 0.2 + attack[home]! - defence[away]!,
        );

        const awayRate = Math.exp(
          0.25 + attack[away]! - defence[home]!,
        );

        matches.push({
          date: new Date(Date.UTC(2025, 0, 1 + day++)),
          homeTeamId: home,
          awayTeamId: away,
          homeGoals: Math.round(homeRate),
          awayGoals: Math.round(awayRate),
        });
      }
    }
  }

  return matches;
}

describe("fitDixonColes", () => {
  it("learns that the strong team attacks better", () => {
    const fit = fitDixonColes(synthetic());

    expect(fit.attack.strong!).toBeGreaterThan(fit.attack.weak!);
    expect(fit.matchesUsed).toBe(720);
    expect(fit.iterations).toBeGreaterThan(0);
    expect(Number.isFinite(fit.logLikelihood)).toBe(true);
  });

  it("learns that the strong team defends better", () => {
    const fit = fitDixonColes(synthetic());

    expect(fit.defence.strong!).toBeLessThan(fit.defence.weak!);
  });

  it("constrains attacks to sum to zero", () => {
    const fit = fitDixonColes(synthetic());

    const sum = Object.values(fit.attack).reduce(
      (a, b) => a + b,
      0,
    );

    expect(sum).toBeCloseTo(0, 8);
  });

  it("keeps rho in bounds", () => {
    const fit = fitDixonColes(synthetic());

    expect(fit.rho).toBeGreaterThanOrEqual(-0.2);
    expect(fit.rho).toBeLessThanOrEqual(0.2);
  });

    it("supports custom iteration limits", () => {
  const matches = synthetic();

  const options = {
    config: {
      ...defaultConfig,
      maxIterations: 50,
    },
  };

  const first = fitDixonColes(matches, options);
  const second = fitDixonColes(matches, options);

  expect(first).toEqual(second);
  expect(first.iterations).toBeLessThanOrEqual(50);
  expect(first.iterations).toBeGreaterThan(0);
});

  it("needs at least two matches", () => {
    expect(() => fitDixonColes([])).toThrow();
  });

  it("excludes matches after the training cutoff", () => {
    const matches = synthetic();
    const cutoff = new Date(2026, 0, 20);

    const fit = fitDixonColes(matches, {
      asOf: cutoff,
    });

    const expectedMatches = matches.filter(
      (match) =>
        new Date(match.date).getTime() <= cutoff.getTime(),
    );

    expect(fit.matchesUsed).toBe(expectedMatches.length);
    expect(fit.matchesUsed).toBeLessThan(matches.length);
  });
});
