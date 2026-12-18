import { describe, expect, it } from "vitest";
import { confidenceBand, matchFixture, type FixtureCandidate } from "./match";

const candidates: FixtureCandidate[] = [
  {
    id: "f1",
    home: "Manchester United",
    away: "Wolverhampton Wanderers",
    league: "Premier League",
    kickoffAt: "2026-12-19T15:00:00Z",
  },
  {
    id: "f2",
    home: "Arsenal",
    away: "Chelsea",
    league: "Premier League",
    kickoffAt: "2026-12-19T17:30:00Z",
  },
];

describe("matchFixture", () => {
  it("matches an exact pair", () => {
    const result = matchFixture(
      { home: "Manchester United", away: "Wolverhampton Wanderers", league: "Premier League", kickoffUtc: "2026-12-19T15:00:00Z" },
      candidates,
    );
    expect(result?.fixtureId).toBe("f1");
    expect(result?.method).toBe("exact");
    expect(result?.confidence).toBeGreaterThan(0.9);
  });

  it("handles swapped home and away", () => {
    const result = matchFixture(
      { home: "Chelsea", away: "Arsenal", league: "Premier League", kickoffUtc: "2026-12-19T17:30:00Z" },
      candidates,
    );
    expect(result?.fixtureId).toBe("f2");
    expect(result?.swapped).toBe(true);
  });

  it("returns null when the kickoff is far away", () => {
    const result = matchFixture(
      { home: "Arsenal", away: "Chelsea", kickoffUtc: "2026-12-21T17:30:00Z" },
      candidates,
    );
    expect(result).toBeNull();
  });

  it("uses aliases", () => {
    const aliases = new Map([["wolves", "wolverhampton wanderers"]]);
    const result = matchFixture(
      { home: "Man Utd", away: "Wolves", kickoffUtc: "2026-12-19T15:00:00Z" },
      candidates,
      aliases,
    );
    expect(result?.fixtureId).toBe("f1");
    expect(result?.method).toBe("alias");
  });

  it("bands confidences", () => {
    expect(confidenceBand(0.9)).toBe("accept");
    expect(confidenceBand(0.7)).toBe("check");
    expect(confidenceBand(0.4)).toBe("unmatched");
  });
});
