import { describe, expect, it } from "vitest";
import { mapBetkingMarket } from "./market-map";

describe("mapBetkingMarket", () => {
  it("maps plain 1X2 selections", () => {
    expect(mapBetkingMarket("1X2", "1")).toEqual({ marketKey: "1X2:HOME", pickKey: "1X2:HOME" });
    expect(mapBetkingMarket("1X2", "X")).toEqual({ marketKey: "1X2:DRAW", pickKey: "1X2:DRAW" });
    expect(mapBetkingMarket("1X2", "2")).toEqual({ marketKey: "1X2:AWAY", pickKey: "1X2:AWAY" });
  });

  it("maps double chance", () => {
    expect(mapBetkingMarket("Double Chance", "1X")).toEqual({ marketKey: "DC:1X", pickKey: "DC:1X" });
    expect(mapBetkingMarket("Double Chance", "X2")).toEqual({ marketKey: "DC:X2", pickKey: "DC:X2" });
  });

  it("maps draw no bet", () => {
    expect(mapBetkingMarket("Draw No Bet", "1")).toEqual({ marketKey: "DNB:HOME", pickKey: "DNB:HOME" });
    expect(mapBetkingMarket("Draw No Bet", "2")).toEqual({ marketKey: "DNB:AWAY", pickKey: "DNB:AWAY" });
  });

  it("maps over/under", () => {
    expect(mapBetkingMarket("Over/Under", "Over 2.5")).toEqual({ marketKey: "OU:2.5:OVER", pickKey: "OU:2.5:OVER" });
  });

  it("rejects half time and enhanced markets", () => {
    expect(mapBetkingMarket("1X2 - Half-Time UP", "2").marketKey).toBeNull();
    expect(mapBetkingMarket("1X2 - 1UP", "1").marketKey).toBeNull();
    expect(mapBetkingMarket("Double Chance & Over/Under 1.5", "1X & Over 1.5").marketKey).toBeNull();
  });
});
