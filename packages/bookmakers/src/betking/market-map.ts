import { canonicalMarkets, normaliseLabel, overUnder } from "../markets";

export function mapBetkingMarket(
  marketName: string,
  selectionName: string,
): { marketKey: string | null; pickKey: string | null } {
  const market = normaliseLabel(marketName);
  const pick = normaliseLabel(selectionName);

  if (market.includes("half-time up") || market.includes("half time up")) {
    if (market.includes("1x2")) {
      if (pick === "1" || pick === "home") return { marketKey: "HTUP:1X2:HOME", pickKey: "HTUP:1X2:HOME" };
      if (pick === "2" || pick === "away") return { marketKey: "HTUP:1X2:AWAY", pickKey: "HTUP:1X2:AWAY" };
    }
    return { marketKey: null, pickKey: null };
  }

  if (market.includes("1up") || market.includes("2up")) {
    if (market.includes("1x2")) {
      const prefix = market.includes("2up") ? "2UP" : "1UP";
      if (pick === "1" || pick === "home") return { marketKey: `${prefix}:HOME`, pickKey: `${prefix}:HOME` };
      if (pick === "2" || pick === "away") return { marketKey: `${prefix}:AWAY`, pickKey: `${prefix}:AWAY` };
    }
    return { marketKey: null, pickKey: null };
  }

  if (market.includes("half") || market.includes("&") || /(^|\s)(1up|2up|up)(\s|$)/.test(market)) {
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
    if (pick === "1" || pick === "home") return { marketKey: "DNB:HOME", pickKey: "DNB:HOME" };
    if (pick === "2" || pick === "away") return { marketKey: "DNB:AWAY", pickKey: "DNB:AWAY" };
  }

  if (market.includes("both teams to score") || market === "btts") {
    if (pick === "yes") return { marketKey: canonicalMarkets.bttsYes, pickKey: canonicalMarkets.bttsYes };
    if (pick === "no") return { marketKey: canonicalMarkets.bttsNo, pickKey: canonicalMarkets.bttsNo };
  }

  if (market.includes("over/under") || market.includes("total goals")) {
    const line = Number((pick.match(/\d+(?:\.\d+)?/) ?? [])[0]);
    const side: "OVER" | "UNDER" | null = pick.includes("over") ? "OVER" : pick.includes("under") ? "UNDER" : null;
    if (Number.isFinite(line) && side) {
      const key = overUnder(line, side);
      return { marketKey: key, pickKey: key };
    }
  }

  return { marketKey: null, pickKey: null };
}
