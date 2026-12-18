import { NextResponse } from "next/server";
import { env } from "@/lib/env";

export const dynamic = "force-dynamic";

export function GET() {
  return NextResponse.json({
    status: "ok",
    db: env.DATABASE_URL ? "configured" : "not_configured",
    redis: env.UPSTASH_REDIS_REST_URL ? "configured" : "not_configured",
    inngest: env.INNGEST_EVENT_KEY ? "configured" : "not_configured",
    providerQuotaUsedPct: null,
    version: "0.1.0",
  });
}
