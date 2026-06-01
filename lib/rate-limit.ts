// lib/rate-limit.ts

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const store = new Map<string, RateLimitEntry>();

const DAILY_LIMIT = 30;
const WINDOW_MS = 24 * 60 * 60 * 1000;

export function checkRateLimit(ip: string): RateLimitResult {
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || now > entry.resetAt) {
    store.set(ip, { count: 1, resetAt: now + WINDOW_MS });
    return {
      allowed: true,
      remaining: DAILY_LIMIT - 1,
      resetAt: now + WINDOW_MS,
    };
  }

  if (entry.count >= DAILY_LIMIT) {
    return { allowed: false, remaining: 0, resetAt: entry.resetAt };
  }

  entry.count++;
  return {
    allowed: true,
    remaining: DAILY_LIMIT - entry.count,
    resetAt: entry.resetAt,
  };
}

export function getRateLimitStatus(ip: string): RateLimitResult {
  const now = Date.now();
  const entry = store.get(ip);

  if (!entry || now > entry.resetAt) {
    return {
      allowed: true,
      remaining: DAILY_LIMIT,
      resetAt: now + WINDOW_MS,
    };
  }

  return {
    allowed: entry.count < DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - entry.count),
    resetAt: entry.resetAt,
  };
}
