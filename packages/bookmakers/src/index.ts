import type { BookmakerId } from "@oddsense/shared";

export type AdapterErrorCode =
  | "CODE_NOT_FOUND"
  | "CODE_EXPIRED"
  | "UPSTREAM_UNAVAILABLE"
  | "UPSTREAM_CHANGED"
  | "RATE_LIMITED";

export interface NormalisedLeg {
  externalEventId: string;
  sport: "football" | "other";
  league?: string;
  country?: string;
  homeTeam: string;
  awayTeam: string;
  kickoffUtc: string;
  marketKey: string | null;
  marketLabelRaw: string;
  specifier?: string;
  pickKey: string | null;
  pickLabelRaw: string;
  odds: number;
  status: "UPCOMING" | "LIVE" | "FINISHED" | "VOID" | "UNKNOWN";
  raw: unknown;
}

export interface NormalisedSlip {
  bookmaker: BookmakerId;
  code: string;
  fetchedAt: string;
  expiresAt?: string;
  totalOdds: number;
  legs: NormalisedLeg[];
}

export interface BookmakerAdapter {
  id: BookmakerId;
  displayName: string;
  codePattern: RegExp;
  supportsExport: boolean;
  fetchSlip(code: string): Promise<NormalisedSlip>;
  healthCheck(): Promise<{ ok: boolean; latencyMs: number; detail?: string }>;
}
