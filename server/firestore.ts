/**
 * Server-side product access for 82SHOPS Open Product Intelligence.
 *
 * The Express server runs on Cloud Run without the Firebase Admin SDK, so it
 * speaks to Firestore through the REST API:
 *  - public reads use the web API key and are therefore subject to
 *    `firestore.rules` (products are public-read, reports are public-read,
 *    claims/admins stay closed), and
 *  - the optional first-boot seed uses the runtime service-account token from
 *    the Cloud Run metadata server, which is why it can create the reserved
 *    seed documents that no browser client is allowed to create.
 *
 * Every network call fails soft: if Firestore is unreachable the site still
 * serves the 23 curated seed dossiers.
 */
import firebaseConfig from '../firebase-applet-config.json';
import { SEED_PRODUCTS } from '../src/data/seedProducts';
import { normalizeProductRecord } from '../src/data/productRecord';
import type { ProductDossier } from '../src/types';

const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId || '(default)';
const API_KEY = firebaseConfig.apiKey;

const REST_ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${encodeURIComponent(
  DATABASE_ID
)}/documents`;

const LIST_CACHE_TTL_MS = 60_000;
const FETCH_TIMEOUT_MS = 5_000;

type RestValue = Record<string, unknown>;

function decodeValue(value: RestValue | undefined | null): unknown {
  if (!value || typeof value !== 'object') return null;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('booleanValue' in value) return value.booleanValue;
  if ('timestampValue' in value) return value.timestampValue;
  if ('nullValue' in value) return null;
  if ('mapValue' in value) {
    const map = value.mapValue as { fields?: Record<string, RestValue> } | undefined;
    return decodeFields(map?.fields || {});
  }
  if ('arrayValue' in value) {
    const arr = value.arrayValue as { values?: RestValue[] } | undefined;
    return (arr?.values || []).map((v) => decodeValue(v));
  }
  if ('referenceValue' in value) return value.referenceValue;
  return null;
}

export function decodeFields(fields: Record<string, RestValue>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(fields || {})) {
    out[key] = decodeValue(value);
  }
  return out;
}

function encodeValue(value: unknown): RestValue {
  if (value === null || value === undefined) return { nullValue: null };
  if (typeof value === 'string') return { stringValue: value };
  if (typeof value === 'boolean') return { booleanValue: value };
  if (typeof value === 'number') {
    return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value };
  }
  if (Array.isArray(value)) {
    return { arrayValue: { values: value.map((v) => encodeValue(v)) } };
  }
  if (typeof value === 'object') {
    const fields: Record<string, RestValue> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      fields[k] = encodeValue(v);
    }
    return { mapValue: { fields } };
  }
  return { nullValue: null };
}

export function encodeFields(record: Record<string, unknown>): Record<string, RestValue> {
  const fields: Record<string, RestValue> = {};
  for (const [k, v] of Object.entries(record)) {
    if (v === undefined) continue;
    fields[k] = encodeValue(v);
  }
  return fields;
}

async function fetchJson(url: string, init?: RequestInit): Promise<{ status: number; body: unknown }> {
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
  } finally {
    clearTimeout(timer);
  }
}

let listCache: { at: number; items: ProductDossier[] } | null = null;

/**
 * Public community dossiers from Firestore (subject to rules), cached for 60s.
 *
 * Uses `documents:runQuery` rather than the collection `documents.list` REST
 * method: with this database both are governed by the same rules, but only
 * runQuery answers anonymously with the web API key, which is how the open
 * `allow list: if true` rule is reachable from the server without credentials.
 */
export async function fetchPublicProducts(force = false): Promise<ProductDossier[]> {
  const now = Date.now();
  if (!force && listCache && now - listCache.at < LIST_CACHE_TTL_MS) {
    return listCache.items;
  }

  const collected: ProductDossier[] = [];
  try {
    for (let page = 0; page < 3; page += 1) {
      const params = new URLSearchParams({ key: API_KEY });
      const { status, body } = await fetchJson(`${REST_ROOT}:runQuery?${params.toString()}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: 'products' }],
            limit: 200,
            offset: page * 200,
          },
        }),
      });
      if (status !== 200 || !Array.isArray(body)) break;

      let found = 0;
      for (const row of body as Array<{ document?: { name?: string; fields?: Record<string, RestValue> } }>) {
        const doc = row.document;
        if (!doc?.name) continue;
        const id = String(doc.name).split('/').pop() || '';
        if (!id) continue;
        collected.push(normalizeProductRecord(id, decodeFields(doc.fields || {})));
        found += 1;
      }
      if (found < 200) break;
    }
  } catch (error) {
    console.warn('[firestore] public product query unavailable:', (error as Error).message);
    listCache = { at: now, items: [] };
    return [];
  }

  listCache = { at: now, items: collected };
  return collected;
}

/** One public product document, or null when it does not exist / is not readable. */
export async function fetchPublicProduct(id: string): Promise<ProductDossier | null> {
  try {
    const params = new URLSearchParams({ key: API_KEY });
    const { status, body } = await fetchJson(
      `${REST_ROOT}/products/${encodeURIComponent(id)}?${params.toString()}`
    );
    if (status !== 200 || !body || typeof body !== 'object') return null;
    const fields = (body as { fields?: Record<string, RestValue> }).fields || {};
    return normalizeProductRecord(id, decodeFields(fields));
  } catch {
    return null;
  }
}

function seedMap(): Map<string, ProductDossier> {
  return new Map(SEED_PRODUCTS.map((p) => [p.id, p]));
}

/**
 * Resolve one dossier by ID: curated seeds first (they are authoritative and
 * protected from takeover), then Firestore for community records.
 */
export async function resolveProduct(id: string): Promise<ProductDossier | null> {
  const seeds = seedMap();
  const seed = seeds.get(id);
  if (seed) {
    // A Firestore copy of a seed may only refine the record; anything else with
    // a seed ID is ignored so a contributor can never shadow the curated entry.
    const remote = await fetchPublicProduct(id);
    if (remote && remote.contributorId === 'seed-curator') {
      return { ...seed, ...remote, imageUrl: seed.imageUrl || remote.imageUrl, isSeed: true };
    }
    return seed;
  }
  const remote = await fetchPublicProduct(id);
  return remote;
}

/** Resolve a GTIN to a dossier for the GS1 Digital Link entry point. */
export async function resolveProductByGtin(gtin: string): Promise<ProductDossier | null> {
  const clean = gtin.replace(/\D/g, '');
  if (!clean) return null;
  const seed = SEED_PRODUCTS.find((p) => (p.gtin || '').replace(/\D/g, '') === clean);
  if (seed) return seed;
  const remote = await fetchPublicProducts();
  return remote.find((p) => (p.gtin || '').replace(/\D/g, '') === clean) || null;
}

/** Seeds merged with public community records; seeds always win on ID collisions. */
export async function resolveCatalog(): Promise<ProductDossier[]> {
  const merged = new Map<string, ProductDossier>();
  for (const seed of SEED_PRODUCTS) merged.set(seed.id, seed);
  for (const remote of await fetchPublicProducts()) {
    const seed = merged.get(remote.id);
    if (seed) {
      // Reserved seed ID: never overwritten, but the recall summary the ingest
      // pipeline patched onto the Firestore copy is carried onto the seed view.
      if (remote.recalls?.length) {
        merged.set(remote.id, {
          ...seed,
          recalls: remote.recalls,
          recallCount: remote.recallCount,
          lastRecallSyncAt: remote.lastRecallSyncAt,
        });
      }
      continue;
    }
    merged.set(remote.id, remote);
  }
  return Array.from(merged.values());
}

/**
 * True when a document with this id already exists (seeds included).
 *
 * Uses the runtime service-account token because the same call has to see
 * reserved seed documents; without a token the caller is told "unknown" and the
 * registration path falls back to a random-suffixed id.
 */
export async function productIdExists(id: string): Promise<boolean | null> {
  const token = await getMetadataToken();
  if (!token) return null;
  try {
    const existing = await fetchJson(`${REST_ROOT}/products/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (existing.status === 200) return true;
    if (existing.status === 404) return false;
    return null;
  } catch {
    return null;
  }
}

/**
 * Publish one community dossier (an AI OSINT draft the visitor confirmed).
 *
 * This is the only server-side write path that accepts visitor-initiated
 * content, so it writes with the Cloud Run service account: Firestore rules
 * keep anonymous clients out of `products` creation entirely, and the express
 * route validates and signs the draft before this function is reached.
 *
 * Never overwrites: a create on an existing id returns 409 and the caller picks
 * another id, so a seed dossier or another contributor's record cannot be
 * replaced through this path.
 */
export async function createCommunityProduct(
  id: string,
  fields: Record<string, unknown>
): Promise<{ ok: true; id: string } | { ok: false; reason: 'conflict' | 'unavailable' | 'failed'; status: number }> {
  const token = await getMetadataToken();
  if (!token) return { ok: false, reason: 'unavailable', status: 503 };
  try {
    const created = await fetchJson(
      `${REST_ROOT}/products?documentId=${encodeURIComponent(id)}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields: encodeFields(fields) }),
      }
    );
    if (created.status === 200 || created.status === 201) {
      listCache = null;
      return { ok: true, id };
    }
    if (created.status === 409) return { ok: false, reason: 'conflict', status: 409 };
    console.warn(`[community] create failed for ${id}: HTTP ${created.status}`);
    return { ok: false, reason: 'failed', status: created.status };
  } catch (error) {
    console.warn(`[community] ${id}: ${(error as Error).message}`);
    return { ok: false, reason: 'failed', status: 502 };
  }
}

async function getMetadataToken(): Promise<string | null> {  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2_000);
    const res = await fetch(
      'http://metadata.google.internal/computeMetadata/v1/instance/service-accounts/default/token',
      { headers: { 'Metadata-Flavor': 'Google' }, signal: controller.signal }
    );
    clearTimeout(timer);
    if (!res.ok) return null;
    const body = (await res.json()) as { access_token?: string };
    return body.access_token || null;
  } catch {
    return null;
  }
}

function seedToDocument(seed: ProductDossier): Record<string, unknown> {
  const now = new Date().toISOString();
  const doc: Record<string, unknown> = {
    id: seed.id,
    name: seed.name,
    nameKo: seed.nameKo,
    manufacturer: seed.manufacturer,
    brand: seed.brand,
    modelNumber: seed.modelNumber,
    category: seed.category,
    summaryEn: seed.summaryEn,
    summaryKo: seed.summaryKo,
    sourceLanguage: seed.sourceLanguage,
    specs: seed.specs,
    officialPageUrl: seed.officialPageUrl,
    documents: seed.documents,
    sourceName: seed.sourceName,
    sourceUrl: seed.sourceUrl,
    licenseNote: seed.licenseNote,
    lastVerifiedDate: seed.lastVerifiedDate,
    infoStatus: seed.infoStatus,
    aiTranslationMeta: seed.aiTranslationMeta,
    relatedModels: seed.relatedModels,
    partNumbers: seed.partNumbers,
    contributorId: 'seed-curator',
    contributorName: seed.contributorName || '82SHOPS Pilot Research',
    createdAt: now,
    updatedAt: now,
  };
  if (seed.gtin) doc.gtin = seed.gtin;
  if (seed.imageUrl) doc.imageUrl = seed.imageUrl;
  if (seed.imageAttribution) doc.imageAttribution = seed.imageAttribution;
  return doc;
}

/**
 * Keep the seeded Firestore copies' imagery in step with the curated code.
 *
 * Stage-1 expansion gave every dossier a local card image. Existing seed
 * documents were created before that, so on boot we patch ONLY the two image
 * fields of documents that (a) carry the reserved `seed-curator` owner and
 * (b) still point at a different image. Specs, provenance, dates and any human
 * edit in the Firebase console are left untouched, and community records are
 * never modified.
 */
export async function syncSeedImages(): Promise<void> {
  if (process.env.DISABLE_SEED_BOOTSTRAP === 'true') return;
  const token = await getMetadataToken();
  if (!token) return;
  const auth = { Authorization: `Bearer ${token}` };
  let patched = 0;

  for (const seed of SEED_PRODUCTS) {
    if (!seed.imageUrl) continue;
    try {
      const existing = await fetchJson(`${REST_ROOT}/products/${encodeURIComponent(seed.id)}`, { headers: auth });
      if (existing.status !== 200 || !existing.body || typeof existing.body !== 'object') continue;
      const fields = ((existing.body as { fields?: Record<string, RestValue> }).fields || {}) as Record<string, RestValue>;
      const owner = decodeValue(fields.contributorId);
      const currentImage = decodeValue(fields.imageUrl);
      if (owner !== 'seed-curator' || currentImage === seed.imageUrl) continue;

      const params = new URLSearchParams();
      params.append('updateMask.fieldPaths', 'imageUrl');
      params.append('updateMask.fieldPaths', 'imageAttribution');
      const patch = await fetchJson(
        `${REST_ROOT}/products/${encodeURIComponent(seed.id)}?${params.toString()}`,
        {
          method: 'PATCH',
          headers: { ...auth, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fields: {
              imageUrl: { stringValue: seed.imageUrl },
              imageAttribution: { stringValue: seed.imageAttribution || '' },
            },
          }),
        }
      );
      if (patch.status === 200) patched += 1;
      else console.warn(`[seed-image] ${seed.id}: HTTP ${patch.status}`);
    } catch (error) {
      console.warn(`[seed-image] ${seed.id}: ${(error as Error).message}`);
      return;
    }
  }

  if (patched > 0) {
    console.log(`[seed-image] image fields refreshed on ${patched} seed document(s)`);
    listCache = null;
  }
}

/**
 * First-boot seed: create any curated dossier missing from `products`.
 *
 * Writes with the Cloud Run service-account token (IAM, rules bypassed), and
 * only for documents that do not exist yet, so an operator's later edits in the
 * Firebase console are never overwritten. Any failure is logged and ignored:
 * the site keeps serving the same records from code.
 */
export async function ensureSeedProducts(): Promise<void> {
  if (process.env.DISABLE_SEED_BOOTSTRAP === 'true') return;
  const token = await getMetadataToken();
  if (!token) {
    console.log('[seed] no runtime service-account token; skipping Firestore seed (serving seeds from code)');
    return;
  }

  const auth = { Authorization: `Bearer ${token}` };
  let created = 0;
  let present = 0;

  for (const seed of SEED_PRODUCTS) {
    try {
      const existing = await fetchJson(`${REST_ROOT}/products/${encodeURIComponent(seed.id)}`, {
        headers: auth,
      });
      if (existing.status === 200) {
        present += 1;
        continue;
      }
      if (existing.status !== 404) {
        console.warn(`[seed] unexpected status ${existing.status} for ${seed.id}; stopping seed run`);
        return;
      }
      const createRes = await fetchJson(
        `${REST_ROOT}/products?documentId=${encodeURIComponent(seed.id)}`,
        {
          method: 'POST',
          headers: { ...auth, 'Content-Type': 'application/json' },
          body: JSON.stringify({ fields: encodeFields(seedToDocument(seed)) }),
        }
      );
      if (createRes.status === 200 || createRes.status === 201) {
        created += 1;
        continue;
      }
      // 409 = already exists, treat as present
      if (createRes.status === 409) {
        present += 1;
        continue;
      }
      console.warn(`[seed] create failed for ${seed.id}: HTTP ${createRes.status}`);
      return;
    } catch (error) {
      console.warn(`[seed] ${seed.id}: ${(error as Error).message}`);
      return;
    }
  }

  console.log(`[seed] Firestore seed check complete: ${created} created, ${present} already present`);
  if (created > 0) listCache = null;
}
