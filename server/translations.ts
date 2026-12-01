/**
 * Persistent translation memory for the four AI interface languages.
 *
 * A dossier opened in Japanese, Chinese, Spanish or German is translated once.
 * The result is written to Firestore (`translations/{productId}__{lang}`) and
 * read back on every later request, so the model is never billed twice for the
 * same product and language — across Cloud Run instances and restarts, not just
 * within one process.
 *
 * Read and write both use the Cloud Run service account token, which is why the
 * public `firestore.rules` do not need a public read rule for this collection:
 * browsers never touch it, they go through `/api/products/translate`.
 */
import { createHash } from 'crypto';
import firebaseConfig from '../firebase-applet-config.json';
import type { AiTranslationLanguage, ProductDossier } from '../src/types';
import { LANGUAGE_META } from '../src/i18n/languages';

const PROJECT_ID = firebaseConfig.projectId;
const DATABASE_ID =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId || '(default)';
const REST_ROOT = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/${encodeURIComponent(
  DATABASE_ID
)}/documents`;

const COLLECTION = 'translations';
/** A draft older than this is regenerated even if the dossier did not change. */
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 180;
const FETCH_TIMEOUT_MS = 4_000;

export interface TranslationDraft {
  targetLanguage: string;
  translatedName: string;
  translatedSummary: string;
  translatedSpecLabels: string[];
  safetyNotice: string;
  generatedAt: string;
  reviewStatus: 'unreviewed_ai_draft';
  productId?: string;
  sourceHash?: string;
  /** Where this response came from, reported to the client as a header. */
  servedFrom?: 'memory' | 'firestore' | 'model';
}

/** Everything the model is allowed to see, hashed so a changed dossier retranslates. */
export function translationSourceHash(product: ProductDossier): string {
  return createHash('sha256')
    .update(
      JSON.stringify([
        product.name,
        product.nameKo,
        product.summaryEn,
        product.summaryKo,
        product.specs.map((s) => s.labelEn),
        product.documents.length,
      ])
    )
    .digest('hex');
}

export function translationDocId(productId: string, lang: AiTranslationLanguage): string {
  return `${productId}__${lang}`;
}

const memory = new Map<string, { draft: TranslationDraft; sourceHash: string; at: number }>();

let cachedToken: { token: string; expiresAt: number } | null = null;

async function serviceToken(): Promise<string | null> {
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

async function fsFetch(url: string, init?: RequestInit): Promise<{ status: number; body: unknown }> {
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
  } catch {
    return { status: 0, body: null };
  } finally {
    clearTimeout(timer);
  }
}

/** Stored draft for a product+language, or null. Never throws. */
export async function getStoredTranslation(
  productId: string,
  lang: AiTranslationLanguage,
  sourceHash: string
): Promise<{ draft: TranslationDraft; from: 'memory' | 'firestore' } | null> {
  const key = translationDocId(productId, lang);
  const hit = memory.get(key);
  if (hit && hit.sourceHash === sourceHash && Date.now() - hit.at < MAX_AGE_MS) {
    return { draft: { ...hit.draft, servedFrom: 'memory' }, from: 'memory' };
  }

  const token = await serviceToken();
  if (!token) return null;

  const { status, body } = await fsFetch(`${REST_ROOT}/${COLLECTION}/${encodeURIComponent(key)}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (status !== 200 || !body || typeof body !== 'object') return null;

  const fields = (body as { fields?: Record<string, { stringValue?: string }> }).fields || {};
  const payload = fields.payload?.stringValue;
  const storedHash = fields.sourceHash?.stringValue || '';
  if (!payload || storedHash !== sourceHash) return null;

  try {
    const draft = JSON.parse(payload) as TranslationDraft;
    memory.set(key, { draft, sourceHash, at: Date.now() });
    return { draft: { ...draft, servedFrom: 'firestore' }, from: 'firestore' };
  } catch {
    return null;
  }
}

/** Persist a fresh draft. Best effort: a failure only costs a future model call. */
export async function saveTranslation(
  productId: string,
  lang: AiTranslationLanguage,
  draft: TranslationDraft
): Promise<boolean> {
  const key = translationDocId(productId, lang);
  const sourceHash = draft.sourceHash || '';
  memory.set(key, { draft, sourceHash, at: Date.now() });

  const token = await serviceToken();
  if (!token) return false;

  const now = new Date().toISOString();
  const { status } = await fsFetch(`${REST_ROOT}/${COLLECTION}/${encodeURIComponent(key)}`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        productId: { stringValue: productId },
        targetLanguage: { stringValue: lang },
        sourceHash: { stringValue: sourceHash },
        payload: { stringValue: JSON.stringify(draft) },
        updatedAt: { timestampValue: now },
      },
    }),
  });
  if (status !== 200) {
    console.warn(`[translate] could not persist ${key}: HTTP ${status}`);
    return false;
  }
  return true;
}

export function translationCacheStats(): { memoryEntries: number } {
  return { memoryEntries: memory.size };
}

/** The exact text sent to the model, kept here so the prompt is auditable. */
export function translationPrompt(product: ProductDossier, lang: AiTranslationLanguage): string {
  const target = LANGUAGE_META[lang].english;
  return `Translate this public product dossier into ${target}. Preserve every model number, part number, standard and SI unit exactly. Produce a short, neutral technical register suitable for an engineering reference site.

Product name (EN): ${product.name}
Product name (KO): ${product.nameKo}
Manufacturer: ${product.manufacturer} · Brand: ${product.brand} · Model: ${product.modelNumber}
Summary (EN): ${product.summaryEn}
Summary (KO): ${product.summaryKo}
Specification labels (EN): ${JSON.stringify(product.specs.map((s) => s.labelEn))}

Return translatedName (natural ${target}, keep the model number), translatedSummary (max 600 characters), translatedSpecLabels (same order and count as the input labels), and safetyNotice (one sentence in ${target} telling the reader to check the original manual for safety-critical values).`;
}
