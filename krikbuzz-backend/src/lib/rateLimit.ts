// Allows `max` hits per `windowMs` for each key (for example a user id or an IP address).
export function makeRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>(); // key -> times of recent hits

  // Returns true when this key has gone over the limit.
  return function isLimited(key: string): boolean {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

    if (recent.length >= max) {
      hits.set(key, recent);
      return true;
    }

    recent.push(now);
    hits.set(key, recent);
    return false;
  };
}
