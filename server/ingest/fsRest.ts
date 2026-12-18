/**
 * Firestore REST plumbing for the ingest pipeline.
 *
 * The recall collections are written and read by the Cloud Run service account,
 * exactly like the first-boot seed: `firestore.rules` stays deny-all for browsers,
 * and nothing about this pipeline requires a rules change.
 *
 * Local development has no metadata server, so every call reports `unavailable`
 * instead of throwing — a dry run is still useful without credentials.
 */
import firebaseConfig from '../../firebase-applet-config.json';
import { decodeFields, encodeFields } from '../firestore';

export const PROJECT_ID = firebaseConfig.projectId;
export const DATABASE_ID =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId || '(default)';

export const REST_ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${encodeURIComponent(
  DATABASE_ID
)}/documents`;

const FETCH_TIMEOUT_MS = 8_000;

let cachedToken: { token: string; expiresAt: number } | null = null;

export async function serviceToken(): Promise<string | null> {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.token;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2_000);
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const body = (await res.json()) as { access_token?: string; expires_in?: number };
    if (!body.access_token) return null;
    cachedToken = {
      token: body.access_token,
      expiresAt: Date.now() + (body.expires_in ?? 3000) * 1000,
    };
    return cachedToken.token;
  } catch {
    return null;
  }
}

export interface FsResult {
  status: number;
  body: unknown;
  error?: string;
}

export async function fsFetch(url: string, init?: RequestInit): Promise<FsResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal, cache: 'no-store' });
    let body: unknown = null;
    try {
      body = await res.json();
    } catch {
      body = null;
    }
    return { status: res.status, body };
  } catch (error) {
    return { status: 0, body: null, error: (error as Error).message };
  } finally {
    clearTimeout(timer);
  }
}

export type RestFields = Record<string, unknown>;

/** One document, decoded, with its id. Null when missing or unauthorized. */
export async function getDocument(
  token: string,
  collection: string,
  id: string
): Promise<{ id: string; data: Record<string, unknown> } | null> {
  const res = await fsFetch(`${REST_ROOT}/${collection}/${encodeURIComponent(id)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (res.status !== 200 || !res.body || typeof res.body !== 'object') return null;
  const fields = (res.body as { fields?: Record<string, unknown> }).fields || {};
  return { id, data: decodeFields(fields as Record<string, Record<string, unknown>>) };
}

/** Create-or-update with an explicit field mask (fields not listed stay as they are). */
export async function patchDocument(
  token: string,
  collection: string,
  id: string,
  fields: RestFields,
  options: { createIfMissing?: boolean; mask?: string[] } = {}
): Promise<{ ok: boolean; status: number; created?: boolean; error?: string }> {
  const mask = options.mask || Object.keys(fields);
  const params = new URLSearchParams();
  for (const fieldPath of mask) params.append('updateMask.fieldPaths', fieldPath);
  if (options.createIfMissing === false) {
    params.append('currentDocument.exists', 'true');
  }
  const encoded = encodeFields(fields);
  const res = await fsFetch(
    `${REST_ROOT}/${collection}/${encodeURIComponent(id)}?${params.toString()}`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ fields: encoded }),
    }
  );
  if (res.status === 200 || res.status === 201) return { ok: true, status: res.status };
  return {
    ok: false,
    status: res.status,
    error: res.error || `HTTP ${res.status}: ${JSON.stringify(res.body).slice(0, 200)}`,
  };
}

/** Structured query limited to one collection; returns decoded rows. */
export async function queryCollection(
  token: string,
  collection: string,
  limit: number,
  orderBy?: { field: string; direction: 'ASCENDING' | 'DESCENDING' },
  offset = 0
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collection }],
    limit,
  };
  if (offset > 0) structuredQuery.offset = offset;
  if (orderBy) structuredQuery.orderBy = [{ field: { fieldPath: orderBy.field }, direction: orderBy.direction }];

  const res = await fsFetch(`${REST_ROOT}:runQuery`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery }),
  });
  if (res.status !== 200 || !Array.isArray(res.body)) return [];
  const out: Array<{ id: string; data: Record<string, unknown> }> = [];
  for (const row of res.body as Array<{ document?: { name?: string; fields?: Record<string, unknown> } }>) {
    const doc = row.document;
    if (!doc?.name) continue;
    const id = String(doc.name).split('/').pop() || '';
    if (!id) continue;
    out.push({ id, data: decodeFields((doc.fields || {}) as Record<string, Record<string, unknown>>) });
  }
  return out;
}

/**
 * Page through one collection in document-id order, continuing after the last
 * document name of the previous page (`startAfter`).
 *
 * Why not offset: the recall list was read with `orderBy publishedAt DESC,
 * offset N`. Hundreds of notices share a publication date (all five tiers of
 * one day's alerts), and across a 300-row offset boundary Firestore returned
 * some of those tied documents twice and skipped others (measured 2026-12-18:
 * 623 rows, 616 unique, 4 records missing from the list while still readable
 * by id). Document names are unique, so a cursor on the name cannot tie.
 */
export async function queryCollectionAfterDocument(
  token: string,
  collection: string,
  limit: number,
  afterDocumentName?: string
): Promise<Array<{ id: string; name: string; data: Record<string, unknown> }>> {
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collection }],
    limit,
    orderBy: [{ field: { fieldPath: '__name__' }, direction: 'ASCENDING' }],
  };
  if (afterDocumentName) structuredQuery.startAfter = { values: [{ referenceValue: afterDocumentName }] };

  const res = await fsFetch(`${REST_ROOT}:runQuery`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ structuredQuery }),
  });
  if (res.status !== 200 || !Array.isArray(res.body)) return [];
  const out: Array<{ id: string; name: string; data: Record<string, unknown> }> = [];
  for (const row of res.body as Array<{ document?: { name?: string; fields?: Record<string, unknown> } }>) {
    const doc = row.document;
    if (!doc?.name) continue;
    const id = String(doc.name).split('/').pop() || '';
    if (!id) continue;
    out.push({ id, name: doc.name, data: decodeFields((doc.fields || {}) as Record<string, Record<string, unknown>>) });
  }
  return out;
}

export { encodeFields, decodeFields };
