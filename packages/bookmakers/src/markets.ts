export const canonicalMarkets = {
  home: "1X2:HOME",
  draw: "1X2:DRAW",
  away: "1X2:AWAY",
  bttsYes: "BTTS:YES",
  bttsNo: "BTTS:NO",
} as const;

export function overUnder(line: number, side: "OVER" | "UNDER") {
  return `OU:${line}:${side}`;
}

export function doubleChance(a: "1X" | "12" | "X2") {
  return `DC:${a}`;
}

export function normaliseLabel(label: string) {
  return label.trim().toLowerCase().replace(/\s+/g, " ");
}
