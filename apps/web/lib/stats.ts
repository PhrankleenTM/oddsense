import { trackedLegs, trackedSlips } from "@oddsense/db";
import { eq } from "drizzle-orm";
import { getDb } from "./db";

const bands = [
  { label: "Under 55%", min: 0, max: 0.55 },
  { label: "55 to 72%", min: 0.55, max: 0.72 },
  { label: "72% and up", min: 0.72, max: 1.01 },
];

export async function userStats(userId: string) {
  const rows = await getDb()
    .select({ leg: trackedLegs })
    .from(trackedLegs)
    .innerJoin(trackedSlips, eq(trackedSlips.id, trackedLegs.tracked_slip_id))
    .where(eq(trackedSlips.user_id, userId));

  const legs = rows.map((r) => r.leg);

  const settled = legs.filter(
    (l) =>
      l.outcome === "WON" ||
      l.outcome === "HALF_WON" ||
      l.outcome === "PUSH" ||
      l.outcome === "HALF_LOST" ||
      l.outcome === "LOST",
  );

  const wins = settled.filter((l) => l.outcome === "WON").length;

  const byBand = bands.map((band) => {
    const inside = settled.filter(
      (l) =>
        l.p_final !== null &&
        Number(l.p_final) >= band.min &&
        Number(l.p_final) < band.max,
    );

    return {
      label: band.label,
      n: inside.length,
      hitRate: inside.length
        ? inside.filter((l) => l.outcome === "WON").length / inside.length
        : null,
      predicted: inside.length
        ? inside.reduce((acc, l) => acc + Number(l.p_final), 0) / inside.length
        : null,
    };
  });

  const ordered = [...settled].sort(
    (a, b) =>
      (a.settled_at?.getTime() ?? 0) -
      (b.settled_at?.getTime() ?? 0),
  );

  let streakType: string | null = null;
  let streak = 0;

  for (let i = ordered.length - 1; i >= 0; i--) {
    const outcome = ordered[i]!.outcome;

    if (streakType === null) {
      streakType = outcome;
      streak = 1;
    } else if (outcome === streakType) {
      streak++;
    } else {
      break;
    }
  }

  return {
    totalLegs: legs.length,
    settled: settled.length,
    wins,
    hitRate: settled.length ? wins / settled.length : null,
    bands: byBand,
    streak: { type: streakType, count: streak },
  };
}
