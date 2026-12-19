import { createDb, type Db } from "@oddsense/db";
import { env } from "./env";

let cached: Db | null = null;

const isBuild = process.env.NEXT_PHASE === "phase-production-build";

export function getDb(): Db {
  if (!env.DATABASE_URL && !isBuild) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!cached) {
    cached = createDb(env.DATABASE_URL ?? "postgresql://build:build@127.0.0.1:1/build");
  }
  return cached;
}
