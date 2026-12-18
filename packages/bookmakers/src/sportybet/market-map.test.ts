import { describe, expect, it } from "vitest";
import { mapSportybetMarket } from "./market-map";

describe("mapSportybetMarket", () => {
  it("maps plain 1X2", () => {
    expect(mapSportybetMarket("1X2", "Home")).toEqual({ marketKey: "1X2:HOME", pickKey: "1X2:HOME" });
    expect(mapSportybetMarket("1X2", "Away")).toEqual({ marketKey: "1X2:AWAY", pickKey: "1X2:AWAY" });
    expect(mapSportybetMarket("1X2", "Draw")).toEqual({ marketKey: "1X2:DRAW", pickKey: "1X2:DRAW" });
  });

  it("maps double chance", () => {
    expect(mapSportybetMarket("Double Chance", "Home or Draw")).toEqual({ marketKey: "DC:1X", pickKey: "DC:1X" });
    expect(mapSportybetMarket("Double Chance", "Home or Away")).toEqual({ marketKey: "DC:12", pickKey: "DC:12" });
    expect(mapSportybetMarket("Double Chance", "Draw or Away")).toEqual({ marketKey: "DC:X2", pickKey: "DC:X2" });
  });

  it("maps full time over/under with its line", () => {
    expect(mapSportybetMarket("Over/Under", "Over 2.5", "total=2.5")).toEqual({
      marketKey: "OU:2.5:OVER",
      pickKey: "OU:2.5:OVER",
    });
  });

  it("rejects enhanced markets", () => {
    expect(mapSportybetMarket("1X2 - 1UP", "Home").marketKey).toBeNull();
    expect(mapSportybetMarket("Double Chance & Over/Under 1.5", "Home/Away & Over 1.5", "total=1.5").marketKey).toBeNull();
  });

  it("maps draw no bet and asian handicap", () => {
    expect(mapSportybetMarket("Draw No Bet", "Home")).toEqual({ marketKey: "DNB:HOME", pickKey: "DNB:HOME" });
    expect(mapSportybetMarket("Asian Handicap", "Home", "hcp=-0.5")).toEqual({
      marketKey: "AH:-0.5:HOME",
      pickKey: "AH:-0.5:HOME",
    });
  });

  it("maps first half over/under to an HT key", () => {
    expect(mapSportybetMarket("1st Half - Over/Under", "Under 2.5", "total=2.5")).toEqual({
      marketKey: "HT:OU:2.5:UNDER",
      pickKey: "HT:OU:2.5:UNDER",
    });
  });
});
