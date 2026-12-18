/**
 * Persistence for the recall pipeline.
 *
 *  - `recalls/{recallId}`             one alert = one page (idempotent upsert)
 *  - `ingest_state/{source}`          cursor, last run, counters
 *  - `ingest_state/translation_budget` daily cap for Gemini warming
 *  - `products/{id}`                  recall summary the product page joins on
 *
 * Idempotency is content-hash based: an unchanged alert is not rewritten, so a
 * daily run does not touch documents (and does not bump their update time).
 */
import { createHash } from 'crypto';
import type { ProductDossier } from '../../src/types';
import type { RecallRecord, RecallSourceId } from './types';
import {
  encodeFields,
  fsFetch,
  getDocument,
  patchDocument,
  queryCollection,
  REST_ROOT,
  serviceToken,
} from './fsRest';

export const RECALLS = 'recalls';
export const INGEST_STATE = 'ingest_state';

/** Fields that change on every run and must not count as a content change. */
const VOLATILE_KEYS = new Set(['provenance', 'updatedAt', 'firstSeenAt', 'translations', 'match', 'contentHash']);

export function contentHashOf(record: RecallRecord): string {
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
export function normalizeStoredRecall(id: string, data: Record<string, unknown>): RecallRecord {
  const product = (data.product || {}) as Record<string, unknown>;
  const hazard = (data.hazard || {}) as Record<string, unknown>;
  const match = (data.match || {}) as Record<string, unknown>;
  const provenance = (data.provenance || {}) as Record<string, unknown>;
  const measures = Array.isArray(data.measures) ? (data.measures as RecallRecord['measures']) : [];
  const images = Array.isArray(product.images) ? (product.images as RecallRecord['product']['images']) : [];

  return {
    recallId: String(data.recallId || id),
    source: (data.source as RecallSourceId) || 'us_cpsc',
    sourceRecordId: String(data.sourceRecordId || ''),
    sourceUrl: String(data.sourceUrl || ''),
    sourceLanguage: data.sourceLanguage === 'ko' ? 'ko' : 'en',
    publishedAt: String(data.publishedAt || ''),
    jurisdiction: (data.jurisdiction as RecallRecord['jurisdiction']) || 'US',
    notifyingCountry: data.notifyingCountry ? String(data.notifyingCountry) : undefined,
    countryOfOrigin: data.countryOfOrigin ? String(data.countryOfOrigin) : undefined,
    title: String(data.title || ''),
    summary: String(data.summary || ''),
    product: {
      name: String(product.name || ''),
      nameOriginal: product.nameOriginal ? String(product.nameOriginal) : undefined,
      brand: product.brand ? String(product.brand) : undefined,
      model: product.model ? String(product.model) : undefined,
      models: asStringArray(product.models),
      modelFromText: Boolean(product.modelFromText),
      batch: product.batch ? String(product.batch) : undefined,
      barcode: product.barcode ? String(product.barcode) : undefined,
      categorySource: product.categorySource ? String(product.categorySource) : undefined,
      description: product.description ? String(product.description) : undefined,
      units: product.units ? String(product.units) : undefined,
      images,
      onlineTraders: asStringArray(product.onlineTraders),
      soldAt: product.soldAt ? String(product.soldAt) : undefined,
      manufacturerCountries: asStringArray(product.manufacturerCountries),
    },
    hazard: {
      riskTypes: asStringArray(hazard.riskTypes),
      danger: String(hazard.danger || ''),
      injuries: hazard.injuries ? String(hazard.injuries) : undefined,
      level: hazard.level ? String(hazard.level) : undefined,
    },
    measures,
    consumerAction: data.consumerAction ? String(data.consumerAction) : undefined,
    legalBasis: asStringArray(data.legalBasis),
    status: data.status === 'closed' ? 'closed' : 'open',
    match: {
      key: (match.key as RecallRecord['match']['key']) || 'none',
      value: String(match.value || ''),
      confidence: Number(match.confidence || 0),
      dossierId: match.dossierId ? String(match.dossierId) : null,
      state: (match.state as RecallRecord['match']['state']) || 'unmatched',
    },
    translations: (data.translations as RecallRecord['translations']) || undefined,
    provenance: {
      fetchedAt: String(provenance.fetchedAt || ''),
      feedUrl: String(provenance.feedUrl || ''),
      dataset: provenance.dataset ? String(provenance.dataset) : undefined,
      sourceDetailId: provenance.sourceDetailId ? String(provenance.sourceDetailId) : undefined,
    },
    contentHash: data.contentHash ? String(data.contentHash) : undefined,
    firstSeenAt: data.firstSeenAt ? String(data.firstSeenAt) : undefined,
    updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
  };
}

export type UpsertAction = 'created' | 'updated' | 'skipped' | 'failed';

/**
 * Idempotent upsert. Reads first so an unchanged alert keeps its original
 * `firstSeenAt` and its document write count at zero.
 */
export async function upsertRecall(
  token: string,
  record: RecallRecord
): Promise<{ action: UpsertAction; recallId: string }> {
  const now = new Date().toISOString();
  const hash = contentHashOf(record);
  const existing = await getDocument(token, RECALLS, record.recallId);

  if (existing) {
    const previousHash = String(existing.data.contentHash || '');
    if (previousHash && previousHash === hash) {
      return { action: 'skipped', recallId: record.recallId };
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
  const result = await patchDocument(token, RECALLS, record.recallId, payload, { mask });
  return { action: result.ok ? (existing ? 'updated' : 'created') : 'failed', recallId: record.recallId };
}

/** Persist the match verdict computed against the live catalogue. */
export async function saveRecallMatch(
  token: string,
  recallId: string,
  match: RecallRecord['match']
): Promise<boolean> {
  const result = await patchDocument(
    token,
    RECALLS,
    recallId,
    { match, updatedAt: new Date().toISOString() },
    { mask: ['match', 'updatedAt'], createIfMissing: false }
  );
  return result.ok;
}

/** Store the warmed translations for one recall (field mask: translations only). */
export async function saveRecallTranslations(
  token: string,
  recallId: string,
  translations: RecallRecord['translations']
): Promise<boolean> {
  const result = await patchDocument(
    token,
    RECALLS,
    recallId,
    { translations, updatedAt: new Date().toISOString() },
    { mask: ['translations', 'updatedAt'], createIfMissing: false }
  );
  return result.ok;
}

/** Newest-first list. Filtering happens in memory: one indexed orderBy, no composite index. */
export async function listRecallDocuments(
  token: string,
  limit = 200
): Promise<Array<{ id: string; record: RecallRecord }>> {
  const rows = await queryCollection(token, RECALLS, Math.min(Math.max(limit, 1), 500), {
    field: 'publishedAt',
    direction: 'DESCENDING',
  });
  return rows.map((row) => ({ id: row.id, record: normalizeStoredRecall(row.id, row.data) }));
}

/**
 * Every stored alert, newest first, in pages of 300.
 *
 * The old reader stopped at 300 while the index and the sitemap were built from
 * that answer, so once the collection grew past 300 the rest of the records
 * would have disappeared from the site with no error anywhere. A page is cheap
 * (one REST call) and 60 seconds of memo keeps hub pages from re-reading it.
 */
export async function listAllRecallDocuments(
  token: string,
  options: { max?: number; pageSize?: number; refresh?: boolean } = {}
): Promise<Array<{ id: string; record: RecallRecord }>> {
  const max = options.max ?? 5000;
  const pageSize = Math.min(Math.max(options.pageSize ?? 300, 1), 500);
  const cacheKey = token.slice(-12);
  const now = Date.now();
  if (!options.refresh && recallCache && recallCache.key === cacheKey && recallCache.expiresAt > now) {
    return recallCache.rows;
  }
  const rows: Array<{ id: string; record: RecallRecord }> = [];
  // Page in document-id order (unique keys, so an offset cannot tie — an offset
  // over publishedAt skipped and repeated rows once a page boundary fell inside
  // a day of hundreds of tied dates), then sort newest-first here.
  // (A startAfter cursor on __name__ returned an empty page from Firestore REST,
  // measured 2026-12-18; an offset over the unique key is the reliable form.)
  for (let offset = 0; offset < max; offset += pageSize) {
    const page = await queryCollection(
      token,
      RECALLS,
      pageSize,
      { field: '__name__', direction: 'ASCENDING' },
      offset
    );
    rows.push(...page.map((row) => ({ id: row.id, record: normalizeStoredRecall(row.id, row.data) })));
    if (page.length < pageSize) break;
  }
  rows.sort(
    (a, b) =>
      (b.record.publishedAt || '').localeCompare(a.record.publishedAt || '') ||
      a.id.localeCompare(b.id)
  );
  recallCache = { key: cacheKey, expiresAt: now + 60_000, rows };
  return rows;
}

let recallCache: { key: string; expiresAt: number; rows: Array<{ id: string; record: RecallRecord }> } | null =
  null;

/** Drops the memo, so a repair or an ingest is visible on the next read. */
export function invalidateRecallCache(): void {
  recallCache = null;
}

export async function getRecallDocument(token: string, recallId: string): Promise<RecallRecord | null> {
  const doc = await getDocument(token, RECALLS, recallId);
  return doc ? normalizeStoredRecall(doc.id, doc.data) : null;
}

export interface ProductRecallSummary {
  recallId: string;
  source: RecallSourceId;
  publishedAt: string;
  headline: string;
  riskLevel?: string;
  matchState: RecallRecord['match']['state'];
  confidence: number;
  sourceUrl: string;
  brand?: string;
  model?: string;
}

export function summarizeForProduct(record: RecallRecord): ProductRecallSummary {
  return {
    recallId: record.recallId,
    source: record.source,
    publishedAt: record.publishedAt,
    headline: record.title,
    riskLevel: record.hazard.level,
    matchState: record.match.state,
    confidence: record.match.confidence,
    sourceUrl: record.sourceUrl,
    brand: record.product.brand,
    model: record.product.model,
  };
}

/**
 * Merge new recall summaries into a product document.
 *
 * Only the three recall fields are written (field mask), so anonymous
 * contributors' dossiers, specs and provenance are untouched. Seeds that were
 * never copied to Firestore report `missing` and are simply skipped.
 */
export async function patchProductRecalls(
  token: string,
  productId: string,
  incoming: ProductRecallSummary[]
): Promise<'patched' | 'unchanged' | 'missing' | 'failed'> {
  const existing = await getDocument(token, 'products', productId);
  if (!existing) return 'missing';

  const current = Array.isArray(existing.data.recalls)
    ? (existing.data.recalls as ProductRecallSummary[])
    : [];
  const byId = new Map<string, ProductRecallSummary>();
  for (const entry of current) {
    if (entry && entry.recallId) byId.set(entry.recallId, entry);
  }
  let changed = false;
  for (const entry of incoming) {
    const previous = byId.get(entry.recallId);
    if (!previous || JSON.stringify(previous) !== JSON.stringify(entry)) changed = true;
    byId.set(entry.recallId, entry);
  }
  if (!changed && current.length === byId.size) return 'unchanged';

  const merged = Array.from(byId.values())
    .sort((a, b) => (a.publishedAt < b.publishedAt ? 1 : -1))
    .slice(0, 24);

  const result = await patchDocument(
    token,
    'products',
    productId,
    {
      recalls: merged,
      recallCount: merged.length,
      lastRecallSyncAt: new Date().toISOString(),
    },
    { mask: ['recalls', 'recallCount', 'lastRecallSyncAt'], createIfMissing: false }
  );
  return result.ok ? 'patched' : 'failed';
}

export async function readIngestState(
  token: string,
  source: string
): Promise<Record<string, unknown> | null> {
  const doc = await getDocument(token, INGEST_STATE, source);
  return doc ? doc.data : null;
}

export async function writeIngestState(
  token: string,
  source: string,
  data: Record<string, unknown>
): Promise<boolean> {
  const payload = { ...data, source, lastRunAt: new Date().toISOString() };
  const result = await patchDocument(token, INGEST_STATE, source, payload, {
    mask: Object.keys(payload),
  });
  return result.ok;
}

/** Remaining Gemini warming budget for today (0 when the cap is already spent). */
export async function translationBudget(token: string, cap: number): Promise<{ used: number; remaining: number }> {
  const today = new Date().toISOString().slice(0, 10);
  const doc = await getDocument(token, INGEST_STATE, 'translation_budget');
  const storedDate = doc ? String(doc.data.date || '') : '';
  const used = doc && storedDate === today ? Number(doc.data.used || 0) : 0;
  return { used, remaining: Math.max(0, cap - used) };
}

export async function addTranslationUsage(token: string, count: number): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const doc = await getDocument(token, INGEST_STATE, 'translation_budget');
  const storedDate = doc ? String(doc.data.date || '') : '';
  const previous = doc && storedDate === today ? Number(doc.data.used || 0) : 0;
  await patchDocument(
    token,
    INGEST_STATE,
    'translation_budget',
    { date: today, used: previous + count, updatedAt: new Date().toISOString() },
    { mask: ['date', 'used', 'updatedAt'] }
  );
}

/** Live catalogue (seeds + community records) for matching. Empty without a token. */
export async function catalogForMatching(token: string | null): Promise<ProductDossier[]> {
  if (!token) return [];
  const rows = await queryCollection(token, 'products', 500);
  const { normalizeProductRecord } = await import('../../src/data/productRecord');
  return rows.map((row) => normalizeProductRecord(row.id, row.data));
}

export async function probeStore(): Promise<{ token: boolean; status: number }> {
  const token = await serviceToken();
  if (!token) return { token: false, status: 0 };
  const res = await fsFetch(`${REST_ROOT}/${RECALLS}?pageSize=1`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return { token: true, status: res.status };
}
