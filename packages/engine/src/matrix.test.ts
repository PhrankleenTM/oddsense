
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

const settlementMatrix = [
  [0.1, 0.1, 0.1],
  [0.1, 0.1, 0.1],
  [0.1, 0.1, 0.2],
];

function expectValidSettlement(result: {
  win: number;
  halfWin: number;
  push: number;
  halfLoss: number;
  loss: number;
}) {
  expect(
    result.win +
      result.halfWin +
      result.push +
      result.halfLoss +
      result.loss,
  ).toBeCloseTo(1, 10);
}

describe("scorelineMatrix", () => {
  it("sums to 1", () => {
    expect(m.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it("stays normalised with a positive rho", () => {
    const sum = scorelineMatrix(0.8, 0.6, 0.1)
      .flat()
      .reduce((a, b) => a + b, 0);

    expect(sum).toBeCloseTo(1, 10);
  });

  it("builds a valid half-time matrix", () => {
    const sum = halfTimeMatrix(1.6, 1.1)
      .flat()
      .reduce((a, b) => a + b, 0);

    expect(sum).toBeCloseTo(1, 10);
  });

  it("rejects invalid model parameters", () => {
    expect(() => scorelineMatrix(-1, 1, 0)).toThrow();
    expect(() => scorelineMatrix(1, 1, 0, 0)).toThrow();
  });
});

describe("market derivations", () => {
  it("1X2 sums to 1", () => {
    const result = derive1x2(m);

    expect(result.home + result.draw + result.away).toBeCloseTo(1, 10);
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

    const result = derive1x2(m);

    expect(result.home).toBeCloseTo(home, 10);
    expect(result.draw).toBeCloseTo(draw, 10);
    expect(result.away).toBeCloseTo(away, 10);

    expect(deriveMarket(m, "DC:1X")!.win).toBeCloseTo(home + draw, 10);
    expect(deriveMarket(m, "BTTS:YES")!.win).toBeCloseTo(btts, 10);
  });

  it("binary markets have no partial outcomes", () => {
    const result = deriveMarket(m, "1X2:HOME")!;

    expect(result.halfWin).toBe(0);
    expect(result.push).toBe(0);
    expect(result.halfLoss).toBe(0);
    expectValidSettlement(result);
  });

  it("over and under complement on half-goal lines", () => {
    const over = deriveMarket(m, "OU:2.5:OVER")!;
    const under = deriveMarket(m, "OU:2.5:UNDER")!;

    expect(over.win + under.win).toBeCloseTo(1, 10);
    expectValidSettlement(over);
    expectValidSettlement(under);
  });

  it("BTTS yes and no complement", () => {
    expect(
      deriveMarket(m, "BTTS:YES")!.win +
        deriveMarket(m, "BTTS:NO")!.win,
    ).toBeCloseTo(1, 10);
  });

  it("DNB retains the draw as a full push", () => {
    const result = derive1x2(m);
    const home = deriveMarket(m, "DNB:HOME")!;
    const away = deriveMarket(m, "DNB:AWAY")!;

    expect(home.win).toBeCloseTo(result.home, 10);
    expect(home.push).toBeCloseTo(result.draw, 10);
    expect(home.loss).toBeCloseTo(result.away, 10);

    expect(away.win).toBeCloseTo(result.away, 10);
    expect(away.push).toBeCloseTo(result.draw, 10);
    expect(away.loss).toBeCloseTo(result.home, 10);
  });

  it("away Asian handicap reverses all settlement outcomes", () => {
    const home = deriveMarket(m, "AH:0.25:HOME")!;
    const away = deriveMarket(m, "AH:0.25:AWAY")!;

    expect(away.win).toBeCloseTo(home.loss, 10);
    expect(away.halfWin).toBeCloseTo(home.halfLoss, 10);
    expect(away.push).toBeCloseTo(home.push, 10);
    expect(away.halfLoss).toBeCloseTo(home.halfWin, 10);
    expect(away.loss).toBeCloseTo(home.win, 10);
  });

  it("Asian handicap outcomes cover everything", () => {
    for (const line of [0, -0.25, -1.5, 0.75]) {
      expectValidSettlement(deriveMarket(m, `AH:${line}:HOME`)!);
    }
  });

  it("whole-number totals correctly identify full pushes", () => {
    const over = deriveMarket(settlementMatrix, "OU:2:OVER")!;
    const under = deriveMarket(settlementMatrix, "OU:2:UNDER")!;

    expect(over.win).toBeCloseTo(0.4, 10);
    expect(over.push).toBeCloseTo(0.3, 10);
    expect(over.loss).toBeCloseTo(0.3, 10);

    expect(under.win).toBeCloseTo(0.3, 10);
    expect(under.push).toBeCloseTo(0.3, 10);
    expect(under.loss).toBeCloseTo(0.4, 10);
  });

  it("Over 2.25 correctly identifies half losses", () => {
    const over = deriveMarket(settlementMatrix, "OU:2.25:OVER")!;

    expect(over.win).toBeCloseTo(0.4, 10);
    expect(over.halfWin).toBe(0);
    expect(over.push).toBe(0);
    expect(over.halfLoss).toBeCloseTo(0.3, 10);
    expect(over.loss).toBeCloseTo(0.3, 10);

    expectValidSettlement(over);
  });

  it("Under 2.25 correctly identifies half wins", () => {
    const under = deriveMarket(settlementMatrix, "OU:2.25:UNDER")!;

    expect(under.win).toBeCloseTo(0.3, 10);
    expect(under.halfWin).toBeCloseTo(0.3, 10);
    expect(under.push).toBe(0);
    expect(under.halfLoss).toBe(0);
    expect(under.loss).toBeCloseTo(0.4, 10);

    expectValidSettlement(under);
  });

  it("Over 2.75 correctly identifies half wins", () => {
    const over = deriveMarket(settlementMatrix, "OU:2.75:OVER")!;

    expect(over.win).toBeCloseTo(0.2, 10);
    expect(over.halfWin).toBeCloseTo(0.2, 10);
    expect(over.push).toBe(0);
    expect(over.halfLoss).toBe(0);
    expect(over.loss).toBeCloseTo(0.6, 10);

    expectValidSettlement(over);
  });

  it("whole-number team totals correctly identify pushes", () => {
    const over = deriveMarket(settlementMatrix, "TT:HOME:1:OVER")!;
    const under = deriveMarket(settlementMatrix, "TT:HOME:1:UNDER")!;

    expect(over.win).toBeCloseTo(0.4, 10);
    expect(over.push).toBeCloseTo(0.3, 10);
    expect(over.loss).toBeCloseTo(0.3, 10);

    expect(under.win).toBeCloseTo(0.3, 10);
    expect(under.push).toBeCloseTo(0.3, 10);
    expect(under.loss).toBeCloseTo(0.4, 10);
  });

  it("European handicap outcomes sum to 1", () => {
    const home = deriveMarket(m, "EH:-1:HOME")!.win;
    const draw = deriveMarket(m, "EH:-1:DRAW")!.win;
    const away = deriveMarket(m, "EH:-1:AWAY")!.win;

    expect(home + draw + away).toBeCloseTo(1, 10);
  });

  it("returns null for an unknown key", () => {
    expect(deriveMarket(m, "CORNERS:9.5:OVER")).toBeNull();
  });

  it("derives half-time markets from the HT prefix", () => {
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
    const result = derive1x2(scaled);

    expect(result.home).toBeCloseTo(0.5, 4);
    expect(result.draw).toBeCloseTo(0.25, 4);
    expect(result.away).toBeCloseTo(0.25, 4);

    expect(scaled.flat().reduce((a, b) => a + b, 0)).toBeCloseTo(1, 10);
  });

  it("rejects invalid target probabilities", () => {
    expect(() =>
      rescaleTo1x2(m, { home: 0.5, draw: 0.5, away: 0.5 }),
    ).toThrow();
  });
});
