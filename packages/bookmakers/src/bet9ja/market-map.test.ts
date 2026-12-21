import { describe, expect, it } from "vitest";
import { mapBet9jaMarket } from "./market-map";

describe("mapBet9jaMarket", () => {
  it("maps plain 1X2 selections", () => {
    expect(mapBet9jaMarket("1X2", "1")).toEqual({ marketKey: "1X2:HOME", pickKey: "1X2:HOME" });
    expect(mapBet9jaMarket("1X2", "X")).toEqual({ marketKey: "1X2:DRAW", pickKey: "1X2:DRAW" });
    expect(mapBet9jaMarket("1X2", "2")).toEqual({ marketKey: "1X2:AWAY", pickKey: "1X2:AWAY" });
  });

  it("maps double chance", () => {
    expect(mapBet9jaMarket("Double Chance", "1X")).toEqual({ marketKey: "DC:1X", pickKey: "DC:1X" });
  });

  it("maps team totals with team context", () => {
    const ctx = { homeTeam: "FC Uta Arad", awayTeam: "Universitatea Cluj" };
    expect(mapBet9jaMarket("FC Uta Arad Over/Under", "Over 1.5", undefined, ctx)).toEqual({
      marketKey: "TT:HOME:1.5:OVER",
      pickKey: "TT:HOME:1.5:OVER",
    });
    expect(mapBet9jaMarket("Universitatea Cluj Over/Under", "Under 2.5", undefined, ctx)).toEqual({
      marketKey: "TT:AWAY:2.5:UNDER",
      pickKey: "TT:AWAY:2.5:UNDER",
    });
  });

  it("maps combo markets", () => {
    expect(mapBet9jaMarket("Double Chance & Over/Under 1.5", "1X & Over", "total=1.5")).toEqual({
      marketKey: "COMBO:DC:1X|OU:1.5:OVER",
      pickKey: "COMBO:DC:1X|OU:1.5:OVER",
    });
    expect(mapBet9jaMarket("Double Chance + Goal/No Goal", "X2 + GG").marketKey).toBe("COMBO:DC:X2|BTTS:YES");
  });

  it("maps draw no bet", () => {
    expect(mapBet9jaMarket("Draw No Bet", "2")).toEqual({ marketKey: "DNB:AWAY", pickKey: "DNB:AWAY" });
  });

  it("maps over/under", () => {
    expect(mapBet9jaMarket("Over/Under", "Over 2.5")).toEqual({ marketKey: "OU:2.5:OVER", pickKey: "OU:2.5:OVER" });
  });

  it("rejects combination and half time markets", () => {
    expect(mapBet9jaMarket("1X2 + Over/Under", "1 & Over").marketKey).toBeNull();
    expect(mapBet9jaMarket("1st Half - Over/Under", "Under 2.5").marketKey).toBeNull();
  });
});
