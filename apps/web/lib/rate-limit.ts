const buckets = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const hits = (buckets.get(key) ?? []).filter((t) => now - t < windowMs);
  if (hits.length >= limit) {
    const retryAfter = Math.ceil((windowMs - (now - hits[0]!)) / 1000);
    return { allowed: false as const, retryAfter };
  }
  hits.push(now);
  buckets.set(key, hits);
  return { allowed: true as const, retryAfter: 0 };
}
