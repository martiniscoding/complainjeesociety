/**
 * Shared per-key rate limiting, counted in Postgres.
 *
 * It used to be a Map in process memory. That is worse than it looks on
 * Vercel: every serverless instance keeps its own counters, so the real limit
 * is (limit x instances) and cold starts reset it — it loosens exactly when a
 * flood scales the app out. The counters now live in the `rate_limits` table,
 * incremented by one atomic upsert, so every instance shares them.
 *
 * The old in-memory limiter survives as a fallback for when the database is
 * unreachable. Degrading to a weak limit beats degrading to none.
 */
import { sql } from "drizzle-orm";
import { getDb } from "@/db";

const DEFAULT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const DEFAULT_LIMIT = 5;
const MAX_TRACKED_KEYS = 10_000;

/** Roughly one write in this many also clears expired rows. */
const PRUNE_ODDS = 50;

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
  /** True when the shared store was unreachable and memory answered instead. */
  degraded: boolean;
};

export type RateLimitOptions = {
  limit?: number;
  windowMs?: number;
};

/** The pre-existing in-process limiter, now only a fallback. */
function checkInMemory(
  key: string,
  limit: number,
  windowMs: number,
): RateLimitResult {
  const now = Date.now();

  if (buckets.size > MAX_TRACKED_KEYS) {
    for (const [k, v] of buckets) if (v.resetAt <= now) buckets.delete(k);
    if (buckets.size > MAX_TRACKED_KEYS) buckets.clear();
  }

  const existing = buckets.get(key);

  if (!existing || existing.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfter: 0, degraded: true };
  }

  if (existing.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      degraded: true,
    };
  }

  existing.count += 1;
  return {
    ok: true,
    remaining: limit - existing.count,
    retryAfter: 0,
    degraded: true,
  };
}

/**
 * Count one hit against `key` and say whether it is allowed.
 *
 * The upsert is a single statement so concurrent requests cannot interleave
 * into a lost update: Postgres serialises them on the primary key. The CASE
 * arms roll the window over in the same statement rather than in a read,
 * decide, write sequence that two instances could race.
 */
export async function checkRateLimit(
  key: string,
  { limit = DEFAULT_LIMIT, windowMs = DEFAULT_WINDOW_MS }: RateLimitOptions = {},
): Promise<RateLimitResult> {
  const windowSecs = Math.ceil(windowMs / 1000);

  try {
    const db = getDb();

    const rows = await db.execute<{ count: number; reset_at: Date }>(sql`
      insert into rate_limits (key, count, reset_at)
      values (${key}, 1, now() + make_interval(secs => ${windowSecs}))
      on conflict (key) do update set
        count = case
          when rate_limits.reset_at <= now() then 1
          else rate_limits.count + 1
        end,
        reset_at = case
          when rate_limits.reset_at <= now() then excluded.reset_at
          else rate_limits.reset_at
        end
      returning count, reset_at
    `);

    const row = Array.from(rows as Iterable<{ count: number; reset_at: Date }>)[0];
    if (!row) throw new Error("rate_limits upsert returned no row");

    // Keep the table from growing without bound, without needing a cron.
    if (Math.random() * PRUNE_ODDS < 1) {
      void db
        .execute(
          sql`delete from rate_limits where reset_at < now() - interval '1 hour'`,
        )
        .catch(() => {});
    }

    const count = Number(row.count);
    const resetAt = new Date(row.reset_at).getTime();
    const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));

    return {
      ok: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfter: count <= limit ? 0 : retryAfter,
      degraded: false,
    };
  } catch (error) {
    console.error("Rate limiter fell back to memory", error);
    return checkInMemory(key, limit, windowMs);
  }
}

/**
 * The ceiling on complaints stored per hour, across everyone.
 *
 * Per-IP limits cannot survive IP rotation — a phone cycling airplane mode or
 * a cheap proxy pool defeats any of them — and Turnstile is a humanity check,
 * not a quantity one. This is the layer that holds regardless, and the only
 * reason "fill the database" is not simply a matter of patience.
 *
 * Set it well above honest traffic: when it trips, real students are turned
 * away too. Raise it with COMPLAINT_GLOBAL_HOURLY_LIMIT.
 */
const GLOBAL_KEY = "global:complaints";
const DEFAULT_GLOBAL_HOURLY_LIMIT = 60;

export function globalHourlyLimit(): number {
  const raw = Number(process.env.COMPLAINT_GLOBAL_HOURLY_LIMIT);
  return Number.isFinite(raw) && raw > 0
    ? Math.floor(raw)
    : DEFAULT_GLOBAL_HOURLY_LIMIT;
}

/**
 * Count one complaint against the global hourly ceiling.
 *
 * Call this only once a submission has passed every other check. Counting
 * rejected attempts would let anyone exhaust the global budget with garbage
 * and lock out the whole school — a denial of service dressed as protection.
 */
export function checkGlobalComplaintCap(): Promise<RateLimitResult> {
  return checkRateLimit(GLOBAL_KEY, {
    limit: globalHourlyLimit(),
    windowMs: 60 * 60 * 1000,
  });
}

/** Clears a key's counter — used after a successful admin login. */
export async function resetRateLimit(key: string): Promise<void> {
  buckets.delete(key);
  try {
    await getDb().execute(sql`delete from rate_limits where key = ${key}`);
  } catch (error) {
    console.error("Could not clear rate limit key", error);
  }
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
