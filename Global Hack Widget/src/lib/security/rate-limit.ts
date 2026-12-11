/**
 * In-memory fixed-window rate limiter (per process). Good enough for a single Node instance;
 * a multi-instance deployment would need a shared store.
 */

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSec: number;
}

const MAX_KEYS = 10_000;
const windows = new Map<string, { start: number; count: number; windowMs: number }>();

function prune(now: number): void {
  for (const [k, w] of windows) if (now - w.start >= w.windowMs) windows.delete(k);
  // Still full of live windows: drop the oldest entries (Map keeps insertion order).
  while (windows.size >= MAX_KEYS) {
    const oldest = windows.keys().next().value;
    if (oldest === undefined) break;
    windows.delete(oldest);
  }
}

export function rateLimit(key: string, limit = 20, windowMs = 60_000, now = Date.now()): RateLimitResult {
  let w = windows.get(key);
  if (!w || now - w.start >= windowMs) {
    if (!w && windows.size >= MAX_KEYS) prune(now);
    windows.delete(key);
    w = { start: now, count: 0, windowMs };
    windows.set(key, w);
  }
  const retryAfterSec = Math.max(1, Math.ceil((w.start + windowMs - now) / 1000));
  if (w.count >= limit) return { ok: false, remaining: 0, retryAfterSec };
  w.count += 1;
  return { ok: true, remaining: Math.max(0, limit - w.count), retryAfterSec: 0 };
}

/** Test helper: forget every window. */
export function resetRateLimits(): void {
  windows.clear();
}

/** Best-effort client identity: first `x-forwarded-for` hop, then `x-real-ip`, else "anonymous". */
export function clientKey(req: { headers: Headers }): string {
  const fwd = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (fwd) return fwd.slice(0, 100);
  const real = req.headers.get("x-real-ip")?.trim();
  if (real) return real.slice(0, 100);
  return "anonymous";
}
