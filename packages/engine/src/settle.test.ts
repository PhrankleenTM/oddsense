import { describe, expect, it } from "vitest";
import { settleMarket } from "./settle";

describe("settleMarket", () => {
  it("settles 1X2", () => {
    expect(settleMarket("1X2:HOME", null, 2, 0)).toBe("WON");
    expect(settleMarket("1X2:AWAY", null, 2, 0)).toBe("LOST");
    expect(settleMarket("1X2:DRAW", null, 1, 1)).toBe("WON");
  });

  it("settles double chance", () => {
    expect(settleMarket("DC:1X", null, 1, 1)).toBe("WON");
    expect(settleMarket("DC:12", null, 1, 1)).toBe("LOST");
    expect(settleMarket("DC:X2", null, 0, 2)).toBe("WON");
  });

  it("settles draw no bet with a push", () => {
    expect(settleMarket("DNB:HOME", null, 1, 1)).toBe("PUSH");
    expect(settleMarket("DNB:HOME", null, 2, 1)).toBe("WON");
    expect(settleMarket("DNB:AWAY", null, 2, 1)).toBe("LOST");
  });

  it("settles over/under including whole-line pushes", () => {
    expect(settleMarket("OU:2.5:OVER", null, 2, 1)).toBe("WON");
    expect(settleMarket("OU:2.5:UNDER", null, 2, 1)).toBe("LOST");
    expect(settleMarket("OU:3:OVER", null, 2, 1)).toBe("PUSH");
  });

  it("settles quarter-line totals with half outcomes", () => {
    // Over 2.25 at exactly two goals: push + loss.
    expect(settleMarket("OU:2.25:OVER", null, 1, 1))
      .toBe("HALF_LOST");

    // Under 2.25 at exactly two goals: push + win.
    expect(settleMarket("OU:2.25:UNDER", null, 1, 1))
      .toBe("HALF_WON");

    // Over 2.75 at exactly three goals: win + push.
    expect(settleMarket("OU:2.75:OVER", null, 2, 1))
      .toBe("HALF_WON");

    // Under 2.75 at exactly three goals: loss + push.
    expect(settleMarket("OU:2.75:UNDER", null, 2, 1))
      .toBe("HALF_LOST");

    expect(settleMarket("OU:2.25:OVER", null, 2, 1))
      .toBe("WON");

    expect(settleMarket("OU:2.75:OVER", null, 1, 1))
      .toBe("LOST");
  });

  it("settles BTTS", () => {
    expect(settleMarket("BTTS:YES", null, 1, 2)).toBe("WON");
    expect(settleMarket("BTTS:NO", null, 1, 2)).toBe("LOST");
  });

  it("settles asian handicaps including quarter lines", () => {
    expect(settleMarket("AH:-1:HOME", null, 2, 1)).toBe("PUSH");
    expect(settleMarket("AH:-0.5:HOME", null, 2, 1)).toBe("WON");

    // Level score on -0.25: half loss.
    expect(settleMarket("AH:-0.25:HOME", null, 1, 1))
      .toBe("HALF_LOST");

    // Level score on +0.25: half win.
    expect(settleMarket("AH:0.25:HOME", null, 1, 1))
      .toBe("HALF_WON");

    // One component pushes while the other wins.
    expect(settleMarket("AH:-0.75:HOME", null, 2, 1))
      .toBe("HALF_WON");

    expect(settleMarket("AH:0.75:HOME", null, 1, 1))
      .toBe("WON");
  });

  it("settles team totals including quarter lines", () => {
    expect(settleMarket("TT:HOME:1.5:OVER", null, 2, 0))
      .toBe("WON");

    expect(settleMarket("TT:AWAY:1.5:OVER", null, 2, 1))
      .toBe("LOST");

    expect(settleMarket("TT:HOME:1.25:OVER", null, 1, 0))
      .toBe("HALF_LOST");

    expect(settleMarket("TT:HOME:1.25:UNDER", null, 1, 0))
      .toBe("HALF_WON");
  });

  it("settles half time markets only with a half time score", () => {
    expect(settleMarket("HT:OU:0.5:OVER", null, 2, 1))
      .toBeNull();

    expect(
      settleMarket(
        "HT:OU:0.5:OVER",
        null,
        2,
        1,
        { home: 1, away: 0 },
      ),
    ).toBe("WON");
  });

  it("settles combo markets", () => {
    expect(
      settleMarket("COMBO:1X2:HOME|OU:1.5:OVER", null, 2, 1),
    ).toBe("WON");

    expect(
      settleMarket("COMBO:1X2:HOME|OU:1.5:OVER", null, 1, 0),
    ).toBe("LOST");

    // A pushed component is neutral in a winning accumulator.
    expect(
      settleMarket("COMBO:DNB:HOME|1X2:HOME", null, 2, 1),
    ).toBe("WON");

    // All pushed components produce a push.
    expect(
      settleMarket("COMBO:DNB:HOME|DNB:AWAY", null, 1, 1),
    ).toBe("PUSH");

    // A partial component cannot be represented as a full combo result.
    expect(
      settleMarket("COMBO:AH:-0.25:HOME|1X2:HOME", null, 1, 1),
    ).toBeNull();
  });

  it("settles path-dependent markets only when provable", () => {
    expect(settleMarket("1UP:HOME", null, 2, 1)).toBe("WON");
    expect(settleMarket("1UP:HOME", null, 1, 2)).toBe("VOID");
    expect(settleMarket("2UP:HOME", null, 3, 1)).toBe("WON");
    expect(settleMarket("2UP:HOME", null, 2, 1)).toBe("VOID");

    expect(
      settleMarket(
        "HTUP:1X2:HOME",
        null,
        1,
        2,
        { home: 1, away: 0 },
      ),
    ).toBe("WON");

    expect(settleMarket("HTUP:1X2:HOME", null, 1, 2))
      .toBe("LOST");

    expect(settleMarket("EG:10:1.5:OVER", null, 2, 1))
      .toBe("VOID");
  });

  it("settles from a goal timeline when provided", () => {
    const timeline = [
      { minute: 10, side: "home" as const },
      { minute: 30, side: "away" as const },
      { minute: 80, side: "away" as const },
    ];

    expect(
      settleMarket("1UP:HOME", null, 1, 2, undefined, timeline),
    ).toBe("WON");

    expect(
      settleMarket("2UP:HOME", null, 1, 2, undefined, timeline),
    ).toBe("LOST");

    expect(
      settleMarket("EG:10:0.5:OVER", null, 1, 2, undefined, timeline),
    ).toBe("WON");

    expect(
      settleMarket("EG:10:1.5:OVER", null, 1, 2, undefined, timeline),
    ).toBe("LOST");
  });

  it("returns null for unknown markets", () => {
    expect(settleMarket("CORNERS:9.5:OVER", null, 1, 1))
      .toBeNull();
  });
});
