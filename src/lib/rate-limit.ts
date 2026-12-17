import "server-only";
import { headers } from "next/headers";

// Fixed-window rate limiter kept in memory. Good for a single instance; when running several
// instances, move the counters to a shared store (e.g. Redis/Upstash) behind the same interface.
type Bucket = { count: number; resetAt: number };
const buckets = new Map<string, Bucket>();

export function hit(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    if (buckets.size > 10_000) sweep(now);
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}

function sweep(now: number) {
  for (const [k, b] of buckets) if (b.resetAt <= now) buckets.delete(k);
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  // Trust only the first hop added by the platform's proxy.
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

/** Limits an action per client IP (and per user when known). Returns false when over the limit. */
export async function allow(action: string, limit: number, windowMs: number, userId?: string) {
  const ip = await clientIp();
  return hit(`${action}:ip:${ip}`, limit, windowMs) && (!userId || hit(`${action}:u:${userId}`, limit, windowMs));
}
