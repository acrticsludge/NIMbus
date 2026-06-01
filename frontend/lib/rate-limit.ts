// lib/rate-limit.ts
// Persists to /tmp so it survives HMR (dev) and works on Vercel (single-instance /tmp).
// Falls back to in-memory if file I/O fails.

import { promises as fs } from 'fs';
import path from 'path';
import os from 'os';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetAt: number;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

interface RateLimitStore {
  entries: Record<string, RateLimitEntry>;
}

const DAILY_LIMIT = 30;
const WINDOW_MS = 24 * 60 * 60 * 1000;

// In-memory fallback if file I/O fails
const fallbackStore = new Map<string, RateLimitEntry>();

function getStorePath(): string {
  // On Vercel, /tmp is the only writable directory.
  // In dev, we use the OS temp dir so it persists across restarts.
  return path.join(
    process.env.VERCEL ? '/tmp' : os.tmpdir(),
    'nimbus-rate-limit.json'
  );
}

async function readStore(): Promise<RateLimitStore> {
  const storePath = getStorePath();
  try {
    const raw = await fs.readFile(storePath, 'utf-8');
    return JSON.parse(raw) as RateLimitStore;
  } catch {
    // File doesn't exist or is corrupt
    return { entries: {} };
  }
}

async function writeStore(store: RateLimitStore): Promise<void> {
  const storePath = getStorePath();
  try {
    await fs.writeFile(storePath, JSON.stringify(store), 'utf-8');
  } catch {
    // File I/O failed — rely on in-memory fallback
  }
}

// Clean up expired entries to keep the file small
function pruneExpired(store: RateLimitStore): void {
  const now = Date.now();
  for (const key of Object.keys(store.entries)) {
    if (now > store.entries[key].resetAt) {
      delete store.entries[key];
    }
  }
}

export async function checkRateLimit(ip: string): Promise<RateLimitResult> {
  const now = Date.now();
  let store: RateLimitStore;
  let usedFallback = false;

  try {
    store = await readStore();
    pruneExpired(store);
  } catch {
    // File-based read failed — fall back to in-memory
    usedFallback = true;
    const entry = fallbackStore.get(ip);
    if (!entry || now > entry.resetAt) {
      fallbackStore.set(ip, { count: 1, resetAt: now + WINDOW_MS });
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

  let result: RateLimitResult;
  const entry = store.entries[ip];

  if (!entry || now > entry.resetAt) {
    store.entries[ip] = { count: 1, resetAt: now + WINDOW_MS };
    result = {
      allowed: true,
      remaining: DAILY_LIMIT - 1,
      resetAt: now + WINDOW_MS,
    };
  } else if (entry.count >= DAILY_LIMIT) {
    result = { allowed: false, remaining: 0, resetAt: entry.resetAt };
  } else {
    entry.count++;
    result = {
      allowed: true,
      remaining: DAILY_LIMIT - entry.count,
      resetAt: entry.resetAt,
    };
  }

  // Persist after mutation (fire-and-forget)
  if (!usedFallback) {
    writeStore(store).catch(() => {});
  }

  return result;
}

export async function getRateLimitStatus(ip: string): Promise<RateLimitResult> {
  const now = Date.now();
  let store: RateLimitStore;

  try {
    store = await readStore();
  } catch {
    const entry = fallbackStore.get(ip);
    if (!entry || now > entry.resetAt) {
      return { allowed: true, remaining: DAILY_LIMIT, resetAt: now + WINDOW_MS };
    }
    return {
      allowed: entry.count < DAILY_LIMIT,
      remaining: Math.max(0, DAILY_LIMIT - entry.count),
      resetAt: entry.resetAt,
    };
  }

  const entry = store.entries[ip];
  if (!entry || now > entry.resetAt) {
    return { allowed: true, remaining: DAILY_LIMIT, resetAt: now + WINDOW_MS };
  }
  return {
    allowed: entry.count < DAILY_LIMIT,
    remaining: Math.max(0, DAILY_LIMIT - entry.count),
    resetAt: entry.resetAt,
  };
}
