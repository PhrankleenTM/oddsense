import { canonicalMarkets, normaliseLabel, overUnder } from "../markets";

function oneXTwo(pick: string): string | null {
  const p = normaliseLabel(pick);
  if (p === "home" || p.includes("home win")) return canonicalMarkets.home;
  if (p === "draw") return canonicalMarkets.draw;
  if (p === "away" || p.includes("away win")) return canonicalMarkets.away;
  return null;
}

function doubleChance(pick: string): string | null {
  const p = normaliseLabel(pick);
  if (p.includes("home") && p.includes("draw")) return "DC:1X";
  if (p.includes("home") && p.includes("away")) return "DC:12";
  if (p.includes("draw") && p.includes("away")) return "DC:X2";
  return null;
}

function overUnderPick(pick: string, specifier: string | undefined): string | null {
  const p = normaliseLabel(pick);
  const lineMatch = p.match(/(\d+(?:\.\d+)?)/) ?? specifier?.match(/total=(\d+(?:\.\d+)?)/);
  const line = lineMatch ? Number(lineMatch[1]) : NaN;
  if (!Number.isFinite(line)) return null;
  if (p.includes("over")) return overUnder(line, "OVER");
  if (p.includes("under")) return overUnder(line, "UNDER");
  return null;
}

export function mapSportybetMarket(
  marketLabel: string,
  pickLabel: string,
  specifier?: string,
): { marketKey: string | null; pickKey: string | null } {
  const market = normaliseLabel(marketLabel);

  if (market.includes("1up") || market.includes("2up") || market.includes("early goals")) {
    return { marketKey: null, pickKey: null };
  }

  if (market.includes("half")) {
    if (market.includes("over/under") && !market.includes("&")) {
      const pick = overUnderPick(pickLabel, specifier);
      if (pick) return { marketKey: `HT:${pick}`, pickKey: `HT:${pick}` };
    }
    return { marketKey: null, pickKey: null };
  }

  if (market.includes("&")) {
    return { marketKey: null, pickKey: null };
  }

  if (market === "1x2") {
    const pick = oneXTwo(pickLabel);
    return { marketKey: pick, pickKey: pick };
  }

  if (market === "double chance") {
    const pick = doubleChance(pickLabel);
    return { marketKey: pick, pickKey: pick };
  }

  if (market === "draw no bet") {
    const p = normaliseLabel(pickLabel);
    if (p.includes("home")) return { marketKey: "DNB:HOME", pickKey: "DNB:HOME" };
    if (p.includes("away")) return { marketKey: "DNB:AWAY", pickKey: "DNB:AWAY" };
  }

  if (market === "asian handicap") {
    const line = specifier?.match(/hcp=(-?\d+(?:\.\d+)?)/)?.[1];
    const p = normaliseLabel(pickLabel);
    const side = p.includes("home") ? "HOME" : p.includes("away") ? "AWAY" : null;
    if (line && side) return { marketKey: `AH:${line}:${side}`, pickKey: `AH:${line}:${side}` };
  }

  if (market.includes("both teams to score") || market === "btts") {
    const p = normaliseLabel(pickLabel);
    if (p.includes("yes")) return { marketKey: canonicalMarkets.bttsYes, pickKey: canonicalMarkets.bttsYes };
    if (p.includes("no")) return { marketKey: canonicalMarkets.bttsNo, pickKey: canonicalMarkets.bttsNo };
  }

  if (market === "over/under" || market.startsWith("over/under")) {
    const pick = overUnderPick(pickLabel, specifier);
    return { marketKey: pick, pickKey: pick };
  }

  if (market === "home o/u" || market === "away o/u") {
    const side = market.startsWith("home") ? "HOME" : "AWAY";
    const pick = overUnderPick(pickLabel, specifier);
    if (!pick) return { marketKey: null, pickKey: null };
    const [, line, ou] = pick.split(":");
    return { marketKey: `TT:${side}:${line}:${ou}`, pickKey: `TT:${side}:${line}:${ou}` };
  }

  return { marketKey: null, pickKey: null };
}
