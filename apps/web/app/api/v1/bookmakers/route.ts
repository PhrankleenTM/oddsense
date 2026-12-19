export const dynamic = "force-dynamic";

import { bookmakerHealth } from "@oddsense/db";
import { allAdapters } from "@oddsense/bookmakers";
import { getDb } from "@/lib/db";
import { ok } from "@/lib/api";

const codeHints: Record<string, string> = {
  sportybet: "5 to 12 letters or numbers",
  bet9ja: "6 to 16 letters or numbers",
  betking: "5 to 16 letters or numbers",
};

export async function GET() {
  const rows = await getDb().select().from(bookmakerHealth);
  const byId = new Map(rows.map((r) => [r.bookmaker, r]));

  return ok(
    allAdapters().map((adapter) => {
      const health = byId.get(adapter.id);
      const status = !adapter.importAvailable || !health?.enabled || health?.circuit_state === "open"
        ? "down"
        : health?.circuit_state === "half_open"
          ? "degraded"
          : "ok";
      return {
        id: adapter.id,
        displayName: adapter.displayName,
        enabled: health?.enabled ?? true,
        supportsExport: adapter.supportsExport,
        codeHint: codeHints[adapter.id],
        status,
      };
    }),
  );
}
