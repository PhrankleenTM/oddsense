import { canonicalMarkets, normaliseLabel, overUnder } from "../markets";

const teamMarketAliases: Record<string, string> = {
  "1x2": canonicalMarkets.home,
  "home win": canonicalMarkets.home,
  "away win": canonicalMarkets.away,
  draw: canonicalMarkets.draw,
  "both teams to score": canonicalMarkets.bttsYes,
};

export function mapMarket(
  marketLabel: string,
  pickLabel: string,
  specifier?: string,
): { marketKey: string | null; pickKey: string | null } {
  const market = normaliseLabel(marketLabel);
  const pick = normaliseLabel(pickLabel);

  if (market.includes("over") || market.includes("under") || /^\d+\.5$/.test(pick)) {
    const line = Number((pick.match(/\d+(\.\d+)?/) ?? specifier ?? [])[0]);
    const side: "OVER" | "UNDER" | null = pick.includes("over") ? "OVER" : pick.includes("under") ? "UNDER" : null;
    if (Number.isFinite(line) && side) {
      return { marketKey: overUnder(line, side), pickKey: overUnder(line, side) };
    }
  }

  if (market.includes("both teams") || market.includes("btts")) {
    if (pick.includes("yes")) return { marketKey: canonicalMarkets.bttsYes, pickKey: canonicalMarkets.bttsYes };
    if (pick.includes("no")) return { marketKey: canonicalMarkets.bttsNo, pickKey: canonicalMarkets.bttsNo };
  }

  const base = teamMarketAliases[market] ?? null;
  if (!base) return { marketKey: null, pickKey: null };

  if (base === canonicalMarkets.home && pick.includes("away")) {
    return { marketKey: canonicalMarkets.away, pickKey: canonicalMarkets.away };
  }
  if (base === canonicalMarkets.away && pick.includes("home")) {
    return { marketKey: canonicalMarkets.home, pickKey: canonicalMarkets.home };
  }
  if (pick.includes("draw")) return { marketKey: canonicalMarkets.draw, pickKey: canonicalMarkets.draw };

  return { marketKey: base, pickKey: base };
}
