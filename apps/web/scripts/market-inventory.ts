import { config } from "dotenv";

config({ path: "../../.env.local" });

async function main() {
  const { createDb, slipLegs } = await import("@oddsense/db");
  const { sql, isNotNull } = await import("drizzle-orm");

  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) throw new Error("DATABASE_URL is missing");
  const db = createDb(databaseUrl);

  const rows = await db
    .select({
      label: slipLegs.market_label_raw,
      total: sql<number>`count(*)::int`,
      modelled: sql<number>`count(*) filter (where ${isNotNull(slipLegs.market_key)})::int`,
    })
    .from(slipLegs)
    .groupBy(slipLegs.market_label_raw)
    .orderBy(sql`count(*) desc`)
    .limit(60);

  console.log("market label".padEnd(46) + "legs".padStart(6) + "modelled".padStart(10));
  for (const row of rows) {
    console.log(String(row.label).slice(0, 45).padEnd(46) + String(row.total).padStart(6) + String(row.modelled).padStart(10));
  }

  const [summary] = await db
    .select({
      legs: sql<number>`count(*)::int`,
      modelled: sql<number>`count(*) filter (where ${isNotNull(slipLegs.market_key)})::int`,
      labels: sql<number>`count(distinct ${slipLegs.market_label_raw})::int`,
    })
    .from(slipLegs);

  console.log(`\n${summary?.legs ?? 0} legs, ${summary?.modelled ?? 0} modelled, ${summary?.labels ?? 0} distinct market labels`);
  process.exit(0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
