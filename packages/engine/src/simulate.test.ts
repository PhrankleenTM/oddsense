import { describe, expect, it } from "vitest";
import { derive1x2, scorelineMatrix } from "./matrix";
import { deriveSimulatedMarket, everLed, mulberry32, simulateEvents } from "./simulate";

const lh = 1.6;
const la = 1.1;
const m = scorelineMatrix(lh, la, 0);

describe("goal time simulation", () => {
  it("is deterministic with a seed", () => {
    const a = simulateEvents(lh, la, mulberry32(7));
    const b = simulateEvents(lh, la, mulberry32(7));
    expect(a).toEqual(b);
  });

  it("1UP is at least the plain win chance", () => {
    const home = derive1x2(m).home;
    const oneUp = deriveSimulatedMarket(lh, la, "1UP:HOME", 8000)!;
    expect(oneUp).toBeGreaterThanOrEqual(home - 0.05);
    expect(oneUp).toBeLessThanOrEqual(1);
  });

  it("2UP is rarer than 1UP", () => {
    const oneUp = deriveSimulatedMarket(lh, la, "1UP:HOME", 8000)!;
    const twoUp = deriveSimulatedMarket(lh, la, "2UP:HOME", 8000)!;
    expect(twoUp).toBeLessThanOrEqual(oneUp);
  });

  it("early goal over lines are ordered", () => {
    const over05 = deriveSimulatedMarket(lh, la, "EG:10:0.5:OVER", 8000)!;
    const over15 = deriveSimulatedMarket(lh, la, "EG:10:1.5:OVER", 8000)!;
    expect(over05).toBeGreaterThan(over15);
    expect(over05).toBeLessThanOrEqual(1);
  });

  it("everLed sees the path, not just the final score", () => {
    const events = [
      { minute: 10, side: "home" as const },
      { minute: 20, side: "away" as const },
      { minute: 30, side: "away" as const },
    ];
    expect(everLed(events, "home")).toBe(true);
    expect(everLed(events, "away")).toBe(true);
  });

  it("uses the score matrix when provided", () => {
    const withMatrix = deriveSimulatedMarket(lh, la, "1UP:HOME", 8000, m)!;
    expect(withMatrix).toBeGreaterThanOrEqual(derive1x2(m).home - 0.05);
    expect(withMatrix).toBeLessThanOrEqual(1);
  });

  it("returns null for unknown simulated markets", () => {
    expect(deriveSimulatedMarket(lh, la, "CORNERS:HOME")).toBeNull();
  });
});
