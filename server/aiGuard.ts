/**
 * Cost and abuse guards for the three Gemini endpoints.
 *
 * Beyond the sliding-window per-IP limit in `server.ts`, this adds:
 *  - a daily per-IP cap and a daily global cap (protects the invoice when the
 *    service is discovered by crawlers or shared on a forum), and
 *  - a response cache so asking the same question, translating the same record
 *    or re-running an extraction on the same product is served from memory
 *    instead of being billed again.
 *
 * All counters are per Cloud Run instance, which is why the global cap is set
 * well above the expected real traffic: it is a fuse, not a precise quota.
 * The authoritative billing guard remains the GCP budget alert + max-instances.
 */
import { createHash } from 'crypto';

function intFromEnv(name: string, fallback: number): number {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : fallback;
}

const DAILY_IP_LIMIT = intFromEnv('AI_DAILY_IP_LIMIT', 30);
const DAILY_GLOBAL_LIMIT = intFromEnv('AI_DAILY_GLOBAL_LIMIT', 600);
const CACHE_MAX_ENTRIES = intFromEnv('AI_CACHE_MAX_ENTRIES', 600);

type DailyCounter = { day: string; count: number };

const perIpDaily = new Map<string, DailyCounter>();
const globalDaily: DailyCounter = { day: '', count: 0 };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function currentDay(): string {
  const d = today();
  if (globalDaily.day !== d) {
    globalDaily.day = d;
    globalDaily.count = 0;
  }
  // Drop stale per-IP buckets once a day (memory hygiene on long-lived instances)
  if (perIpDaily.size > 20_000) {
    for (const [ip, counter] of perIpDaily) {
      if (counter.day !== d) perIpDaily.delete(ip);
    }
  }
  return d;
}

export interface QuotaResult {
  allowed: boolean;
  scope: 'ip' | 'global' | null;
  limit: number;
  used: number;
}

/** Consume one unit of the daily AI quota for this client. */
export function takeAiQuota(clientIp: string): QuotaResult {
  const day = currentDay();

  if (globalDaily.count >= DAILY_GLOBAL_LIMIT) {
    return { allowed: false, scope: 'global', limit: DAILY_GLOBAL_LIMIT, used: globalDaily.count };
  }

  const bucket = perIpDaily.get(clientIp);
  const entry = bucket && bucket.day === day ? bucket : { day, count: 0 };
  if (entry.count >= DAILY_IP_LIMIT) {
    perIpDaily.set(clientIp, entry);
    return { allowed: false, scope: 'ip', limit: DAILY_IP_LIMIT, used: entry.count };
  }

  entry.count += 1;
  perIpDaily.set(clientIp, entry);
  globalDaily.count += 1;
  return { allowed: true, scope: null, limit: DAILY_IP_LIMIT, used: entry.count };
}

interface CacheEntry {
  value: string;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();

export function cacheKey(parts: Array<string | number | undefined>): string {
  return createHash('sha256').update(parts.map((p) => String(p ?? '')).join('\u0000')).digest('hex');
}

export function cacheGet(key: string): string | null {
  const hit = cache.get(key);
  if (!hit) return null;
  if (hit.expiresAt < Date.now()) {
    cache.delete(key);
    return null;
  }
  return hit.value;
}

export function cacheSet(key: string, value: string, ttlMs: number): void {
  if (cache.size >= CACHE_MAX_ENTRIES) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

export function cacheStats(): { entries: number } {
  return { entries: cache.size };
}

export const CACHE_TTL = {
  ask: 1000 * 60 * 60 * 24 * 7,
  translate: 1000 * 60 * 60 * 24 * 30,
  extract: 1000 * 60 * 60 * 24 * 3,
  /** A model lookup is stable for a long time; a miss is retried sooner. */
  lookup: 1000 * 60 * 60 * 24 * 7,
  lookupMiss: 1000 * 60 * 60 * 6,
};

/**
 * Public error text. Internal exception strings, provider messages and stack
 * details stay in server logs; the client receives a stable code and a sentence.
 */
export function publicAiError(
  kind: 'extract' | 'ask' | 'translate',
  error: unknown,
  requestId: string
): { error: string; message: string; requestId: string } {
  console.error(`[ai:${kind}] request ${requestId} failed:`, error instanceof Error ? error.message : error);
  const messages: Record<typeof kind, { error: string; message: string }> = {
    extract: {
      error: 'AI_EXTRACTION_FAILED',
      message: '자료를 구조화하지 못했습니다. 공식 URL, 사양 텍스트, PDF 중 하나로 다시 시도해 주세요.',
    },
    ask: {
      error: 'AI_QA_FAILED',
      message: '답변을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요. 등록된 사양과 원문 링크는 그대로 열람할 수 있습니다.',
    },
    translate: {
      error: 'AI_TRANSLATION_FAILED',
      message: '번역 초안을 생성하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    },
  };
  return { ...messages[kind], requestId };
}

export function newRequestId(): string {
  return Math.random().toString(36).slice(2, 10);
}
