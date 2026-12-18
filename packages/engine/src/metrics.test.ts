import { describe, expect, it } from "vitest";
import { clampProbability, fairOdds, slipMetrics, valueEdge, verdictFor } from "./metrics";

describe("leg metrics", () => {
  it("computes fair odds and value", () => {
    expect(fairOdds(0.5)).toBe(2);
    expect(valueEdge(0.5, 2.2)).toBeCloseTo(0.1, 10);
  });

  it("clamps probabilities", () => {
    expect(clampProbability(0)).toBe(0.02);
    expect(clampProbability(1)).toBe(0.98);
    expect(clampProbability(0.5)).toBe(0.5);
    expect(clampProbability(Number.NaN)).toBe(0.02);
  });
});

describe("slipMetrics", () => {
  it("multiplies legs and sums expected losses", () => {
    const r = slipMetrics([
      { pFinal: 0.8, odds: 1.25 },
      { pFinal: 0.5, odds: 2.0 },
    ]);
    expect(r.jointProbability).toBeCloseTo(0.4, 10);
    expect(r.totalOdds).toBeCloseTo(2.5, 10);
    expect(r.expectedLegsLost).toBeCloseTo(0.7, 10);
    expect(r.valueEdge).toBeCloseTo(0, 10);
  });

  it("handles an empty slip", () => {
    const r = slipMetrics([]);
    expect(r.jointProbability).toBe(1);
    expect(r.totalOdds).toBe(1);
  });
});

describe("verdictFor", () => {
  it("uses the thresholds and grade", () => {
    expect(verdictFor(0.8, "A")).toBe("KEEP");
    expect(verdictFor(0.8, "C")).toBe("MAYBE");
    expect(verdictFor(0.6, "B")).toBe("MAYBE");
    expect(verdictFor(0.4, "A")).toBe("CUT");
  });
});
