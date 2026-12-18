import { describe, expect, it } from "vitest";
import {
  derive1x2,
  deriveHalfTimeMarket,
  deriveMarket,
  halfTimeMatrix,
  rescaleTo1x2,
  scorelineMatrix,
} from "./matrix";

const m = scorelineMatrix(1.6, 1.1, -0.05);

describe("scorelineMatrix", () => {
  it("sums to 1", () => {
    const sum = m.flat().reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
  });

  it("stays normalised with a positive rho", () => {
    const sum = scorelineMatrix(0.8, 0.6, 0.1).flat().reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
  });

  it("builds a valid half time matrix", () => {
    const sum = halfTimeMatrix(1.6, 1.1).flat().reduce((a, b) => a + b, 0);
    expect(sum).toBeCloseTo(1, 10);
  });
});

describe("market derivations", () => {
  it("1X2 sums to 1", () => {
    const r = derive1x2(m);
    expect(r.home + r.draw + r.away).toBeCloseTo(1, 10);
  });

  it("matches brute force for 1X2, DC and BTTS", () => {
    let home = 0;
    let draw = 0;
    let away = 0;
    let btts = 0;
    for (let h = 0; h < m.length; h++) {
      for (let a = 0; a < m[h]!.length; a++) {
        const p = m[h]![a]!;
        if (h > a) home += p;
        else if (h === a) draw += p;
        else away += p;
        if (h >= 1 && a >= 1) btts += p;
      }
    }
    const r = derive1x2(m);
    expect(r.home).toBeCloseTo(home, 10);
    expect(r.draw).toBeCloseTo(draw, 10);
    expect(r.away).toBeCloseTo(away, 10);
    expect(deriveMarket(m, "DC:1X")!.win).toBeCloseTo(home + draw, 10);
    expect(deriveMarket(m, "BTTS:YES")!.win).toBeCloseTo(btts, 10);
  });

  it("over and under complement", () => {
    const over = deriveMarket(m, "OU:2.5:OVER")!.win;
    const under = deriveMarket(m, "OU:2.5:UNDER")!.win;
    expect(over + under).toBeCloseTo(1, 10);
  });

  it("BTTS yes and no complement", () => {
    expect(deriveMarket(m, "BTTS:YES")!.win + deriveMarket(m, "BTTS:NO")!.win).toBeCloseTo(1, 10);
  });

  it("Asian handicap win, push and loss cover everything", () => {
    for (const line of [0, -0.25, -1.5, 0.75]) {
      const r = deriveMarket(m, `AH:${line}:HOME`)!;
      expect(r.win + r.push + r.loss).toBeCloseTo(1, 10);
    }
  });

  it("European handicap outcomes sum to 1", () => {
    const home = deriveMarket(m, "EH:-1:HOME")!.win;
    const draw = deriveMarket(m, "EH:-1:DRAW")!.win;
    const away = deriveMarket(m, "EH:-1:AWAY")!.win;
    expect(home + draw + away).toBeCloseTo(1, 10);
  });

  it("draw no bet covers home and away", () => {
    expect(deriveMarket(m, "DNB:HOME")!.win + deriveMarket(m, "DNB:AWAY")!.win).toBeCloseTo(1, 10);
  });

  it("returns null for an unknown key", () => {
    expect(deriveMarket(m, "CORNERS:9.5:OVER")).toBeNull();
  });

  it("derives half time markets from the HT prefix", () => {
    const over = deriveHalfTimeMarket(1.6, 1.1, 0, "HT:OU:1.5:OVER")!;
    const under = deriveHalfTimeMarket(1.6, 1.1, 0, "HT:OU:1.5:UNDER")!;
    expect(over.win + under.win).toBeCloseTo(1, 10);
    expect(deriveHalfTimeMarket(1.6, 1.1, 0, "HT:1X2:HOME")).not.toBeNull();
  });
});

describe("rescaleTo1x2", () => {
  it("reaches the target margins", () => {
    const target = { home: 0.5, draw: 0.25, away: 0.25 };
    const scaled = rescaleTo1x2(m, target);
    const got = derive1x2(scaled);
    expect(got.home).toBeCloseTo(0.5, 4);
    expect(got.draw).toBeCloseTo(0.25, 4);
    expect(got.away).toBeCloseTo(0.25, 4);
    expect(scaled.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });
});
