// Allows `max` hits per `windowMs` for each key (for example a user id or an IP address).
export function makeRateLimiter(max: number, windowMs: number) {
  const hits = new Map<string, number[]>(); // key -> times of recent hits

  // Returns true when this key has gone over the limit.
  function isLimited(key: string): boolean {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

    if (recent.length >= max) {
      hits.set(key, recent);
      return true;
    }

    recent.push(now);
    hits.set(key, recent);
    return false;
  }

  // How many seconds until this key may try again (0 if it can go now).
  function secondsToWait(key: string): number {
    const oldest = hits.get(key)?.[0];
    if (oldest === undefined) return 0;
    return Math.max(0, Math.ceil((oldest + windowMs - Date.now()) / 1000));
  }

  return { isLimited, secondsToWait };
}
