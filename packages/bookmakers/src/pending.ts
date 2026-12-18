import type { BookmakerId } from "@oddsense/shared";
import { AdapterError, type BookmakerAdapter } from "./types";

function pendingAdapter(id: BookmakerId, displayName: string, codePattern: RegExp): BookmakerAdapter {
  return {
    id,
    displayName,
    codePattern,
    supportsExport: false,
    importAvailable: false,
    async fetchSlip() {
      throw new AdapterError(
        "UPSTREAM_UNAVAILABLE",
        `${displayName} import is not connected yet. Its endpoint shape still has to be verified with a real code.`,
      );
    },
    async healthCheck() {
      return { ok: false, latencyMs: 0, detail: "Not verified" };
    },
  };
}

export const bet9jaAdapter = pendingAdapter("bet9ja", "Bet9ja", /^[A-Z0-9]{6,16}$/i);
export const betkingAdapter = pendingAdapter("betking", "BetKing", /^[A-Z0-9]{5,16}$/i);
