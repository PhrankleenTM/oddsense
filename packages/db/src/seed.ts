import { config } from "dotenv";
import { createDb } from "./client";
import {
  bookmakerHealth,
  featureFlags,
  leagues,
  modelVersions,
  plans,
} from "./schema";

config({ path: "../../.env.local" });

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error("DATABASE_URL is missing");
}

const db = createDb(databaseUrl);

const planRows = [
  {
    code: "free",
    name: "Free",
    price_kobo: 0,
    interval: null,
    recurring: false,
    entitlements: { analysesPerDay: 2, maxLegs: 30, cutsPerAnalysis: 2, exportCode: false, historyDays: 14, frontierLocked: true },
    sort: 0,
  },
  {
    code: "pro_week",
    name: "Pro Weekly",
    price_kobo: 50000,
    interval: "week",
    recurring: false,
    entitlements: { analysesPerDay: 20, maxLegs: 60, cutsPerAnalysis: null, exportCode: true, historyDays: 365, frontierLocked: false },
    sort: 1,
  },
  {
    code: "pro_month",
    name: "Pro Monthly",
    price_kobo: 150000,
    interval: "month",
    recurring: false,
    entitlements: { analysesPerDay: 30, maxLegs: 80, cutsPerAnalysis: null, exportCode: true, historyDays: 365, frontierLocked: false },
    sort: 2,
  },
  {
    code: "pro_month_recurring",
    name: "Pro Monthly (auto renew)",
    price_kobo: 130000,
    interval: "month",
    recurring: true,
    entitlements: { analysesPerDay: 30, maxLegs: 80, cutsPerAnalysis: null, exportCode: true, historyDays: 365, frontierLocked: false },
    sort: 3,
  },
  {
    code: "elite_month",
    name: "Elite Monthly",
    price_kobo: 500000,
    interval: "month",
    recurring: true,
    entitlements: { analysesPerDay: 150, maxLegs: 120, cutsPerAnalysis: null, exportCode: true, historyDays: 730, frontierLocked: false, apiKeys: true },
    sort: 4,
  },
];

const leagueSeed = [
  "England Premier League",
  "England Championship",
  "Spain La Liga",
  "Italy Serie A",
  "Germany Bundesliga",
  "France Ligue 1",
  "Netherlands Eredivisie",
  "Portugal Primeira Liga",
  "Scotland Premiership",
  "Turkey Super Lig",
  "UEFA Champions League",
  "UEFA Europa League",
  "UEFA Conference League",
  "Nigeria NPFL",
  "USA MLS",
  "Brazil Serie A",
  "Argentina Primera",
  "Saudi Pro League",
  "International Friendlies",
  "International Qualifiers",
];

function slug(name: string) {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

async function seed() {
  await db.insert(plans).values(planRows).onConflictDoNothing();

  await db
    .insert(leagues)
    .values(
      leagueSeed.map((name, i) => ({
        provider_id: `pending:${slug(name)}`,
        name,
        country: name.split(" ")[0],
        type: name.startsWith("International") ? "international" : "league",
        tier: i,
        enabled: false,
        analysis_mode: "full",
      })),
    )
    .onConflictDoNothing();

  await db
    .insert(modelVersions)
    .values({
      version: "dc-2026.12.0",
      config: {
        xi: Math.LN2 / 180,
        learningRate: 0.05,
        maxIterations: 400,
        l2: 0.01,
        rhoBounds: [-0.2, 0.2],
        wModel: 0.5,
        wMarket: 0.5,
        wMarketGradeC: 0.8,
        wH2h: 0.15,
        h2hPrior: 8,
        wH2hGoals: 0.1,
        verdictKeep: 0.72,
        verdictCut: 0.55,
        llmAdjustmentBounds: [-0.05, 0.05],
        matrixMaxGoals: 10,
      },
      is_active: true,
    })
    .onConflictDoNothing();

  await db
    .insert(bookmakerHealth)
    .values([{ bookmaker: "sportybet" }, { bookmaker: "bet9ja" }, { bookmaker: "betking" }])
    .onConflictDoNothing();

  await db
    .insert(featureFlags)
    .values([
      { key: "guest_free_analysis", enabled: true },
      { key: "export_code", enabled: false },
      { key: "screenshot_import", enabled: false },
      { key: "market_only_mode", enabled: false },
      { key: "llm_adjustments", enabled: false },
    ])
    .onConflictDoNothing();

  console.log("Seed complete");
}

seed()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error(error);
    process.exit(1);
  });
