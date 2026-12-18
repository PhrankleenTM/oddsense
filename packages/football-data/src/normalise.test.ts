import { describe, expect, it } from "vitest";
import { baseName, markersMatch, nameSimilarity, normaliseTeamName, trigramSimilarity } from "./normalise";

describe("normaliseTeamName", () => {
  it("drops club suffixes and expands abbreviations", () => {
    expect(baseName("Manchester United FC")).toBe("manchester united");
    expect(baseName("Man Utd")).toBe("manchester united");
    expect(baseName("Atlético Madrid")).toBe("atletico madrid");
  });

  it("keeps youth, women and reserve markers apart", () => {
    expect(normaliseTeamName("Arsenal U21").youth).toEqual(["u21"]);
    expect(normaliseTeamName("Chelsea Women").women).toBe(true);
    expect(normaliseTeamName("Bayern Munich II").reserve).toBe(true);
  });

  it("rejects pairs with different markers", () => {
    expect(markersMatch(normaliseTeamName("Arsenal U21"), normaliseTeamName("Arsenal"))).toBe(false);
    expect(markersMatch(normaliseTeamName("Chelsea W"), normaliseTeamName("Chelsea Women"))).toBe(true);
  });
});

describe("similarity", () => {
  it("is 1 for identical names", () => {
    expect(trigramSimilarity("arsenal", "arsenal")).toBe(1);
  });

  it("scores known variants high and unrelated names low", () => {
    expect(nameSimilarity("Man Utd", "Manchester United")).toBeGreaterThan(0.8);
    expect(nameSimilarity("Wolves", "Wolverhampton Wanderers")).toBeGreaterThan(0.3);
    expect(nameSimilarity("Arsenal", "Chelsea")).toBeLessThan(0.3);
  });

  it("never matches a youth team to the senior team", () => {
    expect(nameSimilarity("Arsenal U19", "Arsenal")).toBe(0);
  });
});
