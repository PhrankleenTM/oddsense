import { describe, expect, it } from "vitest";
import { blend, devig, invLogit, logit } from "./market";

describe("devig", () => {
  it("removes the margin with the power method", () => {
    const probs = devig([2.0, 3.5, 4.0]);
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
    expect(probs[0]).toBeGreaterThan(probs[1]!);
    expect(probs[1]).toBeGreaterThan(probs[2]!);
  });

  it("works with two outcomes", () => {
    const probs = devig([1.9, 1.9]);
    expect(probs[0]).toBeCloseTo(0.5, 10);
  });

  it("supports proportional scaling", () => {
    const probs = devig([2.0, 3.5, 4.0], "proportional");
    expect(probs.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it("rejects invalid odds", () => {
    expect(() => devig([0.5, 2])).toThrow();
  });
});

describe("blend", () => {
  it("returns the model when there is no market", () => {
    expect(blend(0.7, null, "A")).toBe(0.7);
  });

  it("gives the market more weight for grade C", () => {
    const market = 0.4;
    const model = 0.9;
    const a = blend(model, market, "A");
    const c = blend(model, market, "C");
    expect(c).toBeLessThan(a);
    expect(c).toBeGreaterThan(market);
    expect(a).toBeLessThan(model);
  });
});

describe("logit", () => {
  it("round trips", () => {
    for (const p of [0.01, 0.2, 0.5, 0.8, 0.99]) {
      expect(invLogit(logit(p))).toBeCloseTo(p, 8);
    }
  });
});
