import { canonicalMarkets, normaliseLabel, overUnder } from "../markets";

type Mapped = { marketKey: string | null; pickKey: string | null };

export function mapBet9jaMarket(marketName: string, selectionName: string, specifier?: string): Mapped {
  const combo = mapCombo(marketName, selectionName, specifier);
  if (combo) return combo;
  return mapSingle(marketName, selectionName, specifier);
}

function mapCombo(marketName: string, selectionName: string, specifier?: string): Mapped | null {
  if (!/[&+]/.test(marketName)) return null;
  const markets = marketName.split(/\s*[&+]\s*/);
  const picks = selectionName.split(/\s*[&+]\s*/);
  if (markets.length !== 2 || picks.length !== 2) return null;

  const first = mapSingle(markets[0] ?? "", picks[0] ?? "", specifier);
  const second = mapSingle(markets[1] ?? "", picks[1] ?? "", specifier);
  if (!first.marketKey || !second.marketKey) return null;

  const key = `COMBO:${first.marketKey}|${second.marketKey}`;
  return { marketKey: key, pickKey: key };
}

function mapSingle(marketName: string, selectionName: string, specifier?: string): Mapped {
  const market = normaliseLabel(marketName);
  const pick = normaliseLabel(selectionName);

  if (market.includes("+") || market.includes("&") || market.includes("half") || /(^|\s)(1up|2up)(\s|$)/.test(market)) {
    return { marketKey: null, pickKey: null };
  }

  if (market === "1x2") {
    if (pick === "1" || pick === "home") return { marketKey: canonicalMarkets.home, pickKey: canonicalMarkets.home };
    if (pick === "x" || pick === "draw") return { marketKey: canonicalMarkets.draw, pickKey: canonicalMarkets.draw };
    if (pick === "2" || pick === "away") return { marketKey: canonicalMarkets.away, pickKey: canonicalMarkets.away };
  }

  if (market === "double chance") {
    if (pick === "1x") return { marketKey: "DC:1X", pickKey: "DC:1X" };
    if (pick === "12") return { marketKey: "DC:12", pickKey: "DC:12" };
    if (pick === "x2") return { marketKey: "DC:X2", pickKey: "DC:X2" };
  }

  if (market === "draw no bet") {
    if (pick === "1") return { marketKey: "DNB:HOME", pickKey: "DNB:HOME" };
    if (pick === "2") return { marketKey: "DNB:AWAY", pickKey: "DNB:AWAY" };
  }

  if (market.includes("both teams to score") || market.includes("goal/no goal") || market === "btts") {
    if (pick === "yes" || pick === "gg") return { marketKey: canonicalMarkets.bttsYes, pickKey: canonicalMarkets.bttsYes };
    if (pick === "no" || pick === "ng") return { marketKey: canonicalMarkets.bttsNo, pickKey: canonicalMarkets.bttsNo };
  }

  if (market.includes("over/under") || market.includes("total goals")) {
    const lineText = pick.match(/\d+(?:\.\d+)?/) ?? market.match(/\d+(?:\.\d+)?/) ?? specifier?.match(/\d+(?:\.\d+)?/);
    const line = Number(lineText?.[0]);
    const side: "OVER" | "UNDER" | null = pick.includes("over") ? "OVER" : pick.includes("under") ? "UNDER" : null;
    if (Number.isFinite(line) && side) {
      const key = overUnder(line, side);
      return { marketKey: key, pickKey: key };
    }
  }

  return { marketKey: null, pickKey: null };
}
