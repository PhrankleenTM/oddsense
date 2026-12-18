type State = { failures: number[]; openedAt: number | null };

const states = new Map<string, State>();

const WINDOW_MS = 2 * 60 * 1000;
const OPEN_MS = 60 * 1000;
const MAX_FAILURES = 5;

function state(key: string): State {
  const existing = states.get(key);
  if (existing) return existing;
  const fresh: State = { failures: [], openedAt: null };
  states.set(key, fresh);
  return fresh;
}

export function isOpen(key: string): boolean {
  const s = state(key);
  if (s.openedAt === null) return false;
  if (Date.now() - s.openedAt >= OPEN_MS) {
    s.openedAt = null;
    s.failures = [];
    return false;
  }
  return true;
}

export function recordSuccess(key: string) {
  const s = state(key);
  s.failures = [];
  s.openedAt = null;
}

export function recordFailure(key: string) {
  const s = state(key);
  const now = Date.now();
  s.failures = s.failures.filter((t) => now - t < WINDOW_MS);
  s.failures.push(now);
  if (s.failures.length >= MAX_FAILURES) {
    s.openedAt = now;
  }
}
