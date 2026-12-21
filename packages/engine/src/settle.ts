export type Settlement = "WON" | "LOST" | "PUSH" | "VOID";

import { everLed, ledBy, scoreAt } from "./simulate";

type Half = "WON" | "PUSH" | "LOST";

function handicapHalf(margin: number, line: number): Half {
  const m = margin + line;
  return m > 0 ? "WON" : m === 0 ? "PUSH" : "LOST";
}

function settleHandicap(margin: number, line: number): Settlement {
  if (Math.abs(line % 0.5) !== 0.25) {
    return handicapHalf(margin, line);
  }
  const halves = [handicapHalf(margin, line - 0.25), handicapHalf(margin, line + 0.25)];
  const won = halves.filter((h) => h === "WON").length;
  const lost = halves.filter((h) => h === "LOST").length;
  if (won > 0 && lost > 0) return "PUSH";
  if (won > 0) return "WON";
  if (lost > 0) return "LOST";
  return "PUSH";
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
      .map((part) => settleMarket(part, null, home, away, halfTime));
    if (results.some((r) => r === "LOST")) return "LOST";
    if (results.every((r) => r === "WON")) return "WON";
    if (results.every((r) => r === "VOID")) return "VOID";
    return "PUSH";
  }

  void pickKey;
  const parts = key.split(":");
  const type = parts[0];
  const margin = home - away;
  const total = home + away;

  if (type === "1UP") {
    if (timeline) return everLed(timeline, parts[1] === "HOME" ? "home" : "away") ? "WON" : "LOST";
    const sideMargin = parts[1] === "HOME" ? margin : -margin;
    return sideMargin > 0 ? "WON" : "VOID";
  }

  if (type === "2UP") {
    if (timeline) return ledBy(timeline, parts[1] === "HOME" ? "home" : "away", 2) ? "WON" : "LOST";
    const sideMargin = parts[1] === "HOME" ? margin : -margin;
    return sideMargin >= 2 ? "WON" : "VOID";
  }

  if (type === "HTUP") {
    const side = parts[2];
    if (timeline) {
      const score = scoreAt(timeline, 45);
      const htMargin = side === "HOME" ? score.home - score.away : score.away - score.home;
      if (htMargin > 0) return "WON";
    } else if (halfTime) {
      const htMargin = side === "HOME" ? halfTime.home - halfTime.away : halfTime.away - halfTime.home;
      if (htMargin > 0) return "WON";
    }
    const fullMargin = side === "HOME" ? margin : -margin;
    return fullMargin > 0 ? "WON" : "LOST";
  }

  if (type === "EG") {
    if (timeline) {
      const minute = Number(parts[1]);
      const line = Number(parts[2]);
      const goals = timeline.filter((event) => event.minute <= minute).length;
      const over = parts[3] === "OVER";
      return (over ? goals > line : goals <= line) ? "WON" : "LOST";
    }
    return "VOID";
  }

  if (type === "1X2") {
    const actual = margin > 0 ? "HOME" : margin === 0 ? "DRAW" : "AWAY";
    return parts[1] === actual ? "WON" : "LOST";
  }

  if (type === "DC") {
    const won =
      parts[1] === "1X" ? margin >= 0 : parts[1] === "X2" ? margin <= 0 : margin !== 0;
    return won ? "WON" : "LOST";
  }

  if (type === "DNB") {
    if (margin === 0) return "PUSH";
    const won = parts[1] === "HOME" ? margin > 0 : margin < 0;
    return won ? "WON" : "LOST";
  }

  if (type === "OU") {
    const line = Number(parts[1]);
    if (total === line) return "PUSH";
    const over = total > line;
    return over === (parts[2] === "OVER") ? "WON" : "LOST";
  }

  if (type === "BTTS") {
    const yes = home > 0 && away > 0;
    return (parts[1] === "YES") === yes ? "WON" : "LOST";
  }

  if (type === "AH") {
    const line = Number(parts[1]);
    const homeSide = parts[2] === "HOME";
    return settleHandicap(homeSide ? margin : -margin, homeSide ? line : -line);
  }

  if (type === "EH") {
    const shifted = margin + Number(parts[1]);
    const actual = shifted > 0 ? "HOME" : shifted === 0 ? "DRAW" : "AWAY";
    return parts[2] === actual ? "WON" : "LOST";
  }

  if (type === "TT") {
    const goals = parts[1] === "HOME" ? home : away;
    const line = Number(parts[2]);
    if (goals === line) return "PUSH";
    const over = goals > line;
    return over === (parts[3] === "OVER") ? "WON" : "LOST";
  }

  return null;
}
