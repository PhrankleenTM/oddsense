
import { describe, expect, it } from "vitest";
import {
  clampProbability,
  fairOdds,
  fairOddsForSettlement,
  slipMetrics,
  valueEdge,
  valueEdgeForSettlement,
  verdictFor,
} from "./metrics";

describe("leg metrics", () => {
  it("computes fair odds and binary-market value", () => {
    expect(fairOdds(0.5)).toBe(2);
    expect(valueEdge(0.5, 2.2)).toBeCloseTo(0.1, 10);
  });

  it("clamps probabilities", () => {
    expect(clampProbability(0)).toBe(0.02);
    expect(clampProbability(1)).toBe(0.98);
    expect(clampProbability(0.5)).toBe(0.5);
    expect(clampProbability(Number.NaN)).toBe(0.02);
  });

  it("calculates fair odds when a full push is possible", () => {
    expect(fairOddsForSettlement(0.4, 0.2)).toBe(2);
  });

  it("calculates expected value with a full push outcome", () => {
    expect(valueEdgeForSettlement(0.4, 0.2, 2)).toBeCloseTo(0, 10);
  });

  it("returns invalid value for invalid legacy settlement probabilities", () => {
    expect(valueEdgeForSettlement(0.5, 0.6, 2)).toBeNaN();
    expect(valueEdgeForSettlement(0.5, 0, 1)).toBeNaN();
  });

  it("calculates fair odds with half wins and half losses", () => {
    expect(fairOddsForSettlement(0.4, 0, 0.2, 0.2, 0.2))
      .toBeCloseTo(1.6, 10);
  });

  it("calculates expected value with all five outcomes", () => {
    const edge = valueEdgeForSettlement(
      0.4,
      0.2,
      0.1,
      0.1,
      0.2,
      2,
    );

    expect(edge).toBeCloseTo(0.25, 10);
  });

  it("rejects invalid five-outcome probabilities", () => {
    expect(
      valueEdgeForSettlement(0.5, 0.2, 0.2, 0.2, 0.2, 2),
    ).toBeNaN();
  });
});

describe("slipMetrics", () => {
  it("multiplies full-win probabilities and sums expected losses", () => {
    const result = slipMetrics([
      { pFinal: 0.8, odds: 1.25 },
      { pFinal: 0.5, odds: 2.0 },
    ]);

    expect(result.jointProbability).toBeCloseTo(0.4, 10);
    expect(result.totalOdds).toBeCloseTo(2.5, 10);
    expect(result.expectedLegsLost).toBeCloseTo(0.7, 10);
    expect(result.expectedLegsPushed).toBe(0);
    expect(result.valueEdge).toBeCloseTo(0, 10);
  });

  it("accounts for full pushes in expected accumulator return", () => {
    const result = slipMetrics([
      { pFinal: 0.4, pPush: 0.2, odds: 2 },
      { pFinal: 0.5, pPush: 0, odds: 2 },
    ]);

    expect(result.jointProbability).toBeCloseTo(0.2, 10);
    expect(result.expectedLegsLost).toBeCloseTo(0.9, 10);
    expect(result.expectedLegsPushed).toBeCloseTo(0.2, 10);
    expect(result.valueEdge).toBeCloseTo(0, 10);
  });

  it("accounts for half wins and half losses in accumulator return", () => {
    const result = slipMetrics([
      {
        pFinal: 0.4,
        pHalfWin: 0.2,
        pPush: 0.1,
        pHalfLoss: 0.1,
        pLoss: 0.2,
        odds: 2,
      },
    ]);

    expect(result.jointProbability).toBeCloseTo(0.4, 10);
    expect(result.expectedLegsLost).toBeCloseTo(0.25, 10);
    expect(result.expectedLegsPushed).toBeCloseTo(0.1, 10);

    // Expected gross return = 1.25; net return = 0.25.
    expect(result.valueEdge).toBeCloseTo(0.25, 10);
  });

  it("uses full-win probability for accumulator success", () => {
    const result = slipMetrics([
      {
        pFinal: 0.4,
        pHalfWin: 0.3,
        pPush: 0,
        pHalfLoss: 0.1,
        pLoss: 0.2,
        odds: 2,
      },
      {
        pFinal: 0.5,
        odds: 2,
      },
    ]);

    expect(result.jointProbability).toBeCloseTo(0.2, 10);
  });

  it("handles an empty slip", () => {
    const result = slipMetrics([]);

    expect(result.jointProbability).toBe(1);
    expect(result.totalOdds).toBe(1);
    expect(result.expectedLegsLost).toBe(0);
    expect(result.expectedLegsPushed).toBe(0);
    expect(result.valueEdge).toBe(0);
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
