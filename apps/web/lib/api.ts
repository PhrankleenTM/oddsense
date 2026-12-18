import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";

export function ok<T>(data: T, init?: ResponseInit) {
  return NextResponse.json({ data, meta: { requestId: randomUUID() } }, init);
}

export function fail(code: string, message: string, status: number, details: Record<string, unknown> = {}) {
  return NextResponse.json(
    { error: { code, message, details }, meta: { requestId: randomUUID() } },
    { status },
  );
}

export const errorStatus: Record<string, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  AGE_NOT_CONFIRMED: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  QUOTA_EXCEEDED: 402,
  COOLING_OFF: 403,
  RATE_LIMITED: 429,
  CODE_NOT_FOUND: 404,
  CODE_EXPIRED: 410,
  UPSTREAM_UNAVAILABLE: 503,
  UPSTREAM_CHANGED: 502,
  UNSUPPORTED_SPORT: 422,
  ANALYSIS_FAILED: 500,
  INTERNAL: 500,
};
