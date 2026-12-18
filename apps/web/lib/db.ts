import { createDb, type Db } from "@oddsense/db";
import { env } from "./env";

let cached: Db | null = null;

export function getDb(): Db {
  if (!env.DATABASE_URL) {
    throw new Error("DATABASE_URL is not set");
  }
  if (!cached) {
    cached = createDb(env.DATABASE_URL);
  }
  return cached;
}
