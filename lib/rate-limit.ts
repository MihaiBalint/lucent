const buckets = new Map<string, { reset: number; count: number }>();

export function takeRateLimit(key: string, now = Date.now(), limit = 30, windowMs = 60_000): { ok: boolean } {
  const current = buckets.get(key);
  if (!current || now >= current.reset) {
    buckets.set(key, { reset: now + windowMs, count: 1 });
    return { ok: true };
  }
  if (current.count >= limit) return { ok: false };
  current.count += 1;
  return { ok: true };
}

export function resetRateLimits(): void {
  buckets.clear();
}
