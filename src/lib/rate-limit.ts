/**
 * Deliberately simple per-IP limiter held in process memory.
 *
 * Good enough to stop a bored student hammering the form. It resets on deploy
 * and is per-instance on serverless, so if JEE Society ever outgrows it, swap
 * the body of `checkRateLimit` for Upstash Redis / Vercel KV — the call sites
 * do not change.
 */
const DEFAULT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const DEFAULT_LIMIT = 5;
const MAX_TRACKED_KEYS = 10_000;

type Bucket = { count: number; resetAt: number };

const globalForLimiter = globalThis as unknown as {
  __jeeSocietyBuckets?: Map<string, Bucket>;
};

const buckets =
  globalForLimiter.__jeeSocietyBuckets ??
  (globalForLimiter.__jeeSocietyBuckets = new Map<string, Bucket>());

export type RateLimitResult = {
  ok: boolean;
  remaining: number;
  /** Seconds until the window resets. */
  retryAfter: number;
};

export type RateLimitOptions = {
  limit?: number;
  windowMs?: number;
};

export function checkRateLimit(
  key: string,
  { limit = DEFAULT_LIMIT, windowMs = DEFAULT_WINDOW_MS }: RateLimitOptions = {},
): RateLimitResult {
  const now = Date.now();

  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    if (buckets.size > MAX_TRACKED_KEYS) buckets.clear();
  }

  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfter: 0 };
  }

  if (existing.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return { ok: true, remaining: limit - existing.count, retryAfter: 0 };
}

/** Clears a key's bucket — used after a successful admin login. */
export function resetRateLimit(key: string): void {
  buckets.delete(key);
}

/** Best-effort client IP behind Vercel's proxy. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return headers.get("x-real-ip")?.trim() || "unknown";
}
