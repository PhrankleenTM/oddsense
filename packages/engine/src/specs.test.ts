import { describe, expect, it } from "vitest";
import { scorelineMatrix } from "./matrix";
import { deriveSpecProbability, listMarketSpecs, registerMarket, specFor } from "./specs";

const m = scorelineMatrix(1.5, 1.0, -0.03);

describe("market specs", () => {
  it("odd and even goals cover everything", () => {
    expect(deriveSpecProbability(m, "OE:ODD")! + deriveSpecProbability(m, "OE:EVEN")!).toBeCloseTo(1, 10);
  });

  it("exact goal totals sum to 1", () => {
    let total = 0;
    for (let n = 0; n <= 20; n++) total += deriveSpecProbability(m, `EG:${n}`)!;
    expect(total).toBeCloseTo(1, 10);
  });

  it("clean sheet yes and no complement each other", () => {
    expect(deriveSpecProbability(m, "CSH:YES")! + deriveSpecProbability(m, "CSH:NO")!).toBeCloseTo(1, 10);
    expect(deriveSpecProbability(m, "CSA:YES")! + deriveSpecProbability(m, "CSA:NO")!).toBeCloseTo(1, 10);
  });

  it("win margin matches a brute force count", () => {
    let brute = 0;
    for (let h = 0; h < m.length; h++) for (let a = 0; a < m[h]!.length; a++) if (h - a === 2) brute += m[h]![a]!;
    expect(deriveSpecProbability(m, "WM:HOME:2")).toBeCloseTo(brute, 10);
  });

  it("goal ranges partition the totals", () => {
    expect(deriveSpecProbability(m, "GRANGE:0-1")! + deriveSpecProbability(m, "GRANGE:2-3")! + deriveSpecProbability(m, "GRANGE:4-20")!).toBeCloseTo(1, 10);
  });

  it("returns null for unknown specs", () => {
    expect(specFor("CORNERS:HOME:9.5")).toBeNull();
    expect(deriveSpecProbability(m, "NOPE:1")).toBeNull();
  });

  it("combines specs with COMBO", () => {
    const combo = deriveSpecProbability(m, "COMBO:OE:ODD|GRANGE:2-3")!;
    const odd = deriveSpecProbability(m, "OE:ODD")!;
    const range = deriveSpecProbability(m, "GRANGE:2-3")!;
    expect(combo).toBeGreaterThan(0);
    expect(combo).toBeLessThanOrEqual(Math.min(odd, range) + 1e-12);
  });

  it("accepts registered specs", () => {
    registerMarket({ key: "TEST:ALWAYS", label: "Always", predicate: () => true });
    expect(deriveSpecProbability(m, "TEST:ALWAYS")).toBeCloseTo(1, 10);
    expect(listMarketSpecs().some((s) => s.key === "TEST:ALWAYS")).toBe(true);
  });
});
