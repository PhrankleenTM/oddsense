export type Settlement =
  | "WON"
  | "HALF_WON"
  | "LOST"
  | "HALF_LOST"
  | "PUSH"
  | "VOID";

import { everLed, ledBy, scoreAt } from "./simulate";

type Half = "WON" | "PUSH" | "LOST";

function handicapHalf(margin: number, line: number): Half {
  const adjusted = margin + line;
  return adjusted > 0 ? "WON" : adjusted === 0 ? "PUSH" : "LOST";
}

function combineQuarterHalves(
  first: Half,
  second: Half,
): Settlement {
  if (first === "WON" && second === "WON") return "WON";
  if (first === "LOST" && second === "LOST") return "LOST";
  if (first === "PUSH" && second === "PUSH") return "PUSH";

  if (
    (first === "WON" && second === "PUSH") ||
    (first === "PUSH" && second === "WON")
  ) {
    return "HALF_WON";
  }

  if (
    (first === "LOST" && second === "PUSH") ||
    (first === "PUSH" && second === "LOST")
  ) {
    return "HALF_LOST";
  }

  // Adjacent quarter-line components should never produce
  // a win/loss combination for the same scoreline.
  return "PUSH";
}

function isQuarterLine(line: number): boolean {
  return Math.abs(line * 2 - Math.round(line * 2)) === 0.5;
}

function splitQuarterLine(line: number): [number, number] {
  const lower = Math.floor(line * 2) / 2;
  return [lower, lower + 0.5];
}

function settleHandicap(margin: number, line: number): Settlement {
  if (!isQuarterLine(line)) {
    return handicapHalf(margin, line);
  }

  const [lower, upper] = splitQuarterLine(line);

  return combineQuarterHalves(
    handicapHalf(margin, lower),
    handicapHalf(margin, upper),
  );
}

function totalHalf(goals: number, line: number, over: boolean): Half {
  if (goals === line) return "PUSH";

  const resultIsOver = goals > line;
  return resultIsOver === over ? "WON" : "LOST";
}

function settleTotal(
  goals: number,
  line: number,
  over: boolean,
): Settlement {
  if (!isQuarterLine(line)) {
    return totalHalf(goals, line, over);
  }

  const [lower, upper] = splitQuarterLine(line);

  return combineQuarterHalves(
    totalHalf(goals, lower, over),
    totalHalf(goals, upper, over),
  );
}

export function settleMarket(
  marketKey: string,
  pickKey: string | null,
  homeGoals: number,
  awayGoals: number,
  halfTime?: { home: number; away: number },
  timeline?: { minute: number; side: "home" | "away" }[],
): Settlement | null {
  let home = homeGoals;
  let away = awayGoals;
  let key = marketKey;

  if (key.startsWith("HT:")) {
    if (!halfTime) return null;

    home = halfTime.home;
    away = halfTime.away;
    key = key.slice(3);
  }

  if (key.startsWith("COMBO:")) {
    const results = key
      .slice("COMBO:".length)
      .split("|")
      .map((part) =>
        settleMarket(part, null, home, away, halfTime, timeline),
      );

    // A combo containing an unmodelled or partial settlement
    // cannot safely be represented by one full-leg outcome.
    if (
      results.some(
        (result) =>
          result === null ||
          result === "HALF_WON" ||
          result === "HALF_LOST",
      )
    ) {
      return null;
    }

    if (results.some((result) => result === "LOST")) {
      return "LOST";
    }

    const activeResults = results.filter(
      (result) => result !== "VOID",
    );

    if (activeResults.length === 0) return "VOID";

    if (activeResults.every((result) => result === "PUSH")) {
      return "PUSH";
    }

    // A push is neutral in an accumulator. If the remaining
    // active components win, the combo wins.
    return "WON";
  }

  void pickKey;

  const parts = key.split(":");
  const type = parts[0];
  const margin = home - away;
  const total = home + away;

  if (type === "1UP") {
    if (timeline) {
      return everLed(
        timeline,
        parts[1] === "HOME" ? "home" : "away",
      )
        ? "WON"
        : "LOST";
    }

    const sideMargin = parts[1] === "HOME" ? margin : -margin;
    return sideMargin > 0 ? "WON" : "VOID";
  }

  if (type === "2UP") {
    if (timeline) {
      return ledBy(
        timeline,
        parts[1] === "HOME" ? "home" : "away",
        2,
      )
        ? "WON"
        : "LOST";
    }

    const sideMargin = parts[1] === "HOME" ? margin : -margin;
    return sideMargin >= 2 ? "WON" : "VOID";
  }

  if (type === "HTUP") {
    const side = parts[2];

    if (timeline) {
      const score = scoreAt(timeline, 45);
      const htMargin =
        side === "HOME"
          ? score.home - score.away
          : score.away - score.home;

      if (htMargin > 0) return "WON";
    } else if (halfTime) {
      const htMargin =
        side === "HOME"
          ? halfTime.home - halfTime.away
          : halfTime.away - halfTime.home;

      if (htMargin > 0) return "WON";
    }

    const fullMargin = side === "HOME" ? margin : -margin;
    return fullMargin > 0 ? "WON" : "LOST";
  }

  if (type === "EG") {
    if (timeline) {
      const minute = Number(parts[1]);
      const line = Number(parts[2]);
      const goals = timeline.filter(
        (event) => event.minute <= minute,
      ).length;
      const over = parts[3] === "OVER";

      return (over ? goals > line : goals <= line)
        ? "WON"
        : "LOST";
    }

    return "VOID";
  }

  if (type === "1X2") {
    const actual =
      margin > 0 ? "HOME" : margin === 0 ? "DRAW" : "AWAY";

    return parts[1] === actual ? "WON" : "LOST";
  }

  if (type === "DC") {
    const won =
      parts[1] === "1X"
        ? margin >= 0
        : parts[1] === "X2"
          ? margin <= 0
          : margin !== 0;

    return won ? "WON" : "LOST";
  }

  if (type === "DNB") {
    if (margin === 0) return "PUSH";

    const won =
      parts[1] === "HOME" ? margin > 0 : margin < 0;

    return won ? "WON" : "LOST";
  }

  if (type === "OU") {
    const line = Number(parts[1]);
    const over = parts[2] === "OVER";

    return settleTotal(total, line, over);
  }

  if (type === "BTTS") {
    const yes = home > 0 && away > 0;

    return (parts[1] === "YES") === yes ? "WON" : "LOST";
  }

  if (type === "AH") {
    const line = Number(parts[1]);
    const homeSide = parts[2] === "HOME";

    return settleHandicap(
      homeSide ? margin : -margin,
      homeSide ? line : -line,
    );
  }

  if (type === "EH") {
    const shifted = margin + Number(parts[1]);
    const actual =
      shifted > 0 ? "HOME" : shifted === 0 ? "DRAW" : "AWAY";

    return parts[2] === actual ? "WON" : "LOST";
  }

  if (type === "TT") {
    const goals = parts[1] === "HOME" ? home : away;
    const line = Number(parts[2]);
    const over = parts[3] === "OVER";

    return settleTotal(goals, line, over);
  }

  return null;
}
