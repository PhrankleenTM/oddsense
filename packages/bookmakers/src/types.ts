import type { BookmakerId } from "@oddsense/shared";

export type AdapterErrorCode =
  | "CODE_NOT_FOUND"
  | "CODE_EXPIRED"
  | "UPSTREAM_UNAVAILABLE"
  | "UPSTREAM_CHANGED"
  | "RATE_LIMITED";

export class AdapterError extends Error {
  constructor(
    public readonly code: AdapterErrorCode,
    message: string,
    public readonly retryable = false,
  ) {
    super(message);
    this.name = "AdapterError";
  }
}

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

export interface FetchCtx {
  signal?: AbortSignal;
}

export interface ResolveResult {
  resolved: NormalisedLeg[];
  dropped: { leg: NormalisedLeg; reason: string }[];
  notes: string[];
}

export interface BookmakerAdapter {
  id: BookmakerId;
  displayName: string;
  codePattern: RegExp;
  supportsExport: boolean;
  importAvailable: boolean;
  fetchSlip(code: string, ctx?: FetchCtx): Promise<NormalisedSlip>;
  healthCheck(): Promise<{ ok: boolean; latencyMs: number; detail?: string }>;
  exportSlip?(legs: NormalisedLeg[]): Promise<{ code: string; url?: string }>;
  resolveSelections?(legs: NormalisedLeg[]): Promise<ResolveResult>;
}

export interface RawSlip {
  bookmaker: BookmakerId;
  code: string;
  payload: unknown;
  fetchedAt: string;
}
