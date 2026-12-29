/**
 * Persistence for the direct-buy (소비자24 해외직구 실태조사) pipeline.
 *
 *  - `direct_buy/{id}`        one inspection row = one document (idempotent upsert)
 *  - `ingest_state/directbuy` cursor (newest post number seen), counters, RSS notices
 *
 * Deliberately a separate collection from `recalls`: the recall hub, its
 * statistics and its sitemap stay untouched, and the `/direct-buy` table reads
 * both collections at render time (see src/data/directBuy.ts).
 */
import { createHash } from 'crypto';
import type { DirectBuyRecord } from './directBuyTypes';
import { fsFetch, getDocument, patchDocument, queryCollection, REST_ROOT } from './fsRest';
import { INGEST_STATE } from './store';

export const DIRECT_BUY = 'direct_buy';

/** Fields that change on every run and do not count as a content change. */
const VOLATILE_KEYS = new Set(['fetchedAt', 'updatedAt', 'firstSeenAt', 'contentHash']);

export function directBuyContentHash(record: DirectBuyRecord): string {
  const stable: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(record)) {
    if (VOLATILE_KEYS.has(key)) continue;
    stable[key] = value;
  }
  return createHash('sha256').update(JSON.stringify(stable)).digest('hex');
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)).filter(Boolean) : [];
}

/** Rebuild a typed record from a Firestore document. */
export function normalizeStoredDirectBuy(id: string, data: Record<string, unknown>): DirectBuyRecord {
  return {
    id: String(data.id || id),
    source: 'kr_consumer24',
    sourceRecordId: String(data.sourceRecordId || ''),
    bbsId: String(data.bbsId || ''),
    postNo: Number(data.postNo || 0),
    sourceUrl: String(data.sourceUrl || ''),
    publishedAt: String(data.publishedAt || ''),
    agency: String(data.agency || ''),
    postTitle: String(data.postTitle || ''),
    category: String(data.category || ''),
    productInfo: String(data.productInfo || ''),
    platformsRaw: asStringArray(data.platformsRaw),
    result: String(data.result || ''),
    imageUrl: data.imageUrl ? String(data.imageUrl) : undefined,
    legalBasis: asStringArray(data.legalBasis),
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    fetchedAt: String(data.fetchedAt || ''),
    firstSeenAt: data.firstSeenAt ? String(data.firstSeenAt) : undefined,
    updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
    contentHash: data.contentHash ? String(data.contentHash) : undefined,
  };
}

export type DirectBuyUpsertAction = 'created' | 'updated' | 'skipped' | 'failed';

/** Idempotent upsert: an unchanged row keeps its firstSeenAt and costs no write. */
export async function upsertDirectBuy(
  token: string,
  record: DirectBuyRecord
): Promise<{ action: DirectBuyUpsertAction; id: string }> {
  const now = new Date().toISOString();
  const hash = directBuyContentHash(record);
  const existing = await getDocument(token, DIRECT_BUY, record.id);

  if (existing) {
    const previousHash = String(existing.data.contentHash || '');
    if (previousHash && previousHash === hash) {
      return { action: 'skipped', id: record.id };
    }
  }

  const payload: Record<string, unknown> = {
    ...record,
    contentHash: hash,
    updatedAt: now,
  };
  if (!existing) payload.firstSeenAt = now;
  else payload.firstSeenAt = existing.data.firstSeenAt || now;

  const mask = Object.keys(payload).filter((key) => payload[key] !== undefined);
  const result = await patchDocument(token, DIRECT_BUY, record.id, payload, { mask });
  return { action: result.ok ? (existing ? 'updated' : 'created') : 'failed', id: record.id };
}

let directBuyCache: { key: string; expiresAt: number; rows: Array<{ id: string; record: DirectBuyRecord }> } | null =
  null;

/**
 * Every stored inspection row, newest first, in pages of 300 (same document-id
 * cursor the recall reader uses). 60 seconds of memo keeps hub and API reads
 * from re-listing the collection.
 */
export async function listAllDirectBuyDocuments(
  token: string,
  options: { max?: number; pageSize?: number; refresh?: boolean } = {}
): Promise<Array<{ id: string; record: DirectBuyRecord }>> {
  const max = options.max ?? 20000;
  const pageSize = Math.min(Math.max(options.pageSize ?? 300, 1), 500);
  const cacheKey = token.slice(-12);
  const now = Date.now();
  if (!options.refresh && directBuyCache && directBuyCache.key === cacheKey && directBuyCache.expiresAt > now) {
    return directBuyCache.rows;
  }
  const rows: Array<{ id: string; record: DirectBuyRecord }> = [];
  for (let offset = 0; offset < max; offset += pageSize) {
    const page = await queryCollection(
      token,
      DIRECT_BUY,
      pageSize,
      { field: '__name__', direction: 'ASCENDING' },
      offset
    );
    rows.push(...page.map((row) => ({ id: row.id, record: normalizeStoredDirectBuy(row.id, row.data) })));
    if (page.length < pageSize) break;
  }
  rows.sort(
    (a, b) =>
      (b.record.publishedAt || '').localeCompare(a.record.publishedAt || '') ||
      b.record.postNo - a.record.postNo ||
      a.id.localeCompare(b.id)
  );
  directBuyCache = { key: cacheKey, expiresAt: now + 60_000, rows };
  return rows;
}

/** Drops the memo, so an ingest is visible on the next read. */
export function invalidateDirectBuyCache(): void {
  directBuyCache = null;
}

/** Live probe for `/internal/ingest/status`: one-document list answer with the service token. */
export async function probeDirectBuyStore(token: string): Promise<{ status: number }> {
  const res = await fsFetch(`${REST_ROOT}/${DIRECT_BUY}?pageSize=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return { status: res.status };
}

/** `ingest_state/directbuy`: cursor (newest post number read), counters, RSS links. */
export const DIRECT_BUY_STATE_ID = 'directbuy';

export async function readDirectBuyState(token: string): Promise<Record<string, unknown> | null> {
  const doc = await getDocument(token, INGEST_STATE, DIRECT_BUY_STATE_ID);
  return doc ? doc.data : null;
}

export async function writeDirectBuyState(
  token: string,
  data: Record<string, unknown>
): Promise<boolean> {
  const payload = { ...data, source: DIRECT_BUY_STATE_ID, lastRunAt: new Date().toISOString() };
  const result = await patchDocument(token, INGEST_STATE, DIRECT_BUY_STATE_ID, payload, {
    mask: Object.keys(payload),
  });
  return result.ok;
}
