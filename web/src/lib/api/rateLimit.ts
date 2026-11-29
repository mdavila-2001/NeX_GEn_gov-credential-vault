/**
 * Rate limiter de ventana fija en memoria. En serverless el estado vive por instancia, así que es
 * una protección "best effort" de cuota (no un límite global); suficiente para frenar ráfagas.
 */
export interface RateLimitDecision {
  allowed: boolean;
  /** Segundos hasta que se reabre la ventana (cabecera `Retry-After`). */
  retryAfterSecs: number;
}

export interface RateLimiterOptions {
  limit: number;
  windowMs: number;
  now?: () => number;
  /** Máximo de claves retenidas; al superarlo se purgan las ventanas vencidas. */
  maxKeys?: number;
}

interface Bucket {
  count: number;
  resetAt: number;
}

export function createRateLimiter({ limit, windowMs, now = Date.now, maxKeys = 10_000 }: RateLimiterOptions) {
  const buckets = new Map<string, Bucket>();

  function prune(at: number) {
    for (const [key, bucket] of buckets) if (bucket.resetAt <= at) buckets.delete(key);
  }

  function check(key: string): RateLimitDecision {
    const at = now();
    if (buckets.size >= maxKeys) prune(at);
    const current = buckets.get(key);
    if (!current || current.resetAt <= at) {
      buckets.set(key, { count: 1, resetAt: at + windowMs });
      return { allowed: true, retryAfterSecs: 0 };
    }
    current.count += 1;
    const allowed = current.count <= limit;
    return { allowed, retryAfterSecs: allowed ? 0 : Math.ceil((current.resetAt - at) / 1000) };
  }

  return { check, reset: () => buckets.clear() };
}
