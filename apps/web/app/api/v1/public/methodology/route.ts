export const dynamic = "force-dynamic";

import { ok } from "@/lib/api";

export async function GET() {
  return ok({
    modelVersion: "dc-2026.12.0",
    dataSources: ["Bookmaker slip endpoints", "ESPN public fixtures and results"],
    methods: [
      "Team attack and defence ratings from a time-decayed Dixon-Coles fit",
      "Scoreline matrix with the low-score correction, up to 10 goals per side",
      "Market probabilities de-vigged with the power method when odds are available",
      "Model and market blended in log-odds space, with more market weight at grade C",
      "Head to head shrunk toward the model with a prior of 8 meetings",
      "Slip chance multiplies legs and assumes independence between fixtures",
      "AI adjustments are capped at 5 percentage points and need a cited source",
    ],
    limitations: [
      "No guarantees. Long accumulators stay long shots.",
      "Independence is an assumption: legs on the same fixture are handled exactly, others are multiplied.",
      "Injuries, lineups and detailed odds are limited while free data sources are used.",
      "Calibration maps apply after 1,000 settled legs.",
    ],
  });
}
