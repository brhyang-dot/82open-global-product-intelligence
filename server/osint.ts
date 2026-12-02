/**
 * The "missing model" desk: a model identifier that is not in the catalog is
 * looked up on the open web, shown as a preview, and — only after the visitor
 * confirms — written to Firestore as a new `/p/:id` dossier.
 *
 * Two rules shape this file:
 *
 *  1. The model may only state what an official source says. The prompt asks
 *     for the manufacturer's own pages and accredited registries, every line of
 *     the preview carries the source it came from, and an unclear identifier
 *     returns found=false instead of a guess.
 *  2. The browser never decides what gets published. The validated preview is
 *     signed with an HMAC derived from the server's own API key, so the
 *     registration endpoint can tell a real preview from an invented one, and a
 *     preview expires so a stale draft cannot be replayed later.
 */
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { Type } from '@google/genai';
import { SEED_PRODUCT_ID_SET } from '../src/data/seedProducts';
import type {
  DocumentType,
  OsintLookupDraft,
  ProductCategory,
  ProductDocument,
  ProductSpec,
} from '../src/types';

export const OSINT_CATEGORIES: ProductCategory[] = [
  'industrial_components',
  'electronics_instruments',
  'tools_maintenance',
  'repair_parts',
  'it_digital',
  'home_appliance',
];

const DOCUMENT_TYPES: DocumentType[] = [
  'User Manual',
  'Datasheet',
  'Installation Guide',
  'Parts List',
  'Safety Sheet',
];

export const DRAFT_TOKEN_TTL_MS = 1000 * 60 * 45;

export function cleanText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

/**
 * Search engines hand out redirect links instead of the page they found. Those
 * are not sources: a dossier that cites one gives the reader a tracking hop
 * instead of a manufacturer page, so they are refused as official URLs.
 */
const SEARCH_REDIRECT_HOSTS = [
  'vertexaisearch.cloud.google.com',
  'google.com',
  'google.co.kr',
  'google.co.jp',
  'bing.com',
  'duckduckgo.com',
  'search.yahoo.com',
  'yandex.com',
];

function isSearchRedirectHost(host: string): boolean {
  return SEARCH_REDIRECT_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
}

export function isPublicHttpUrl(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (parsed.username || parsed.password) return false;
    const host = parsed.hostname.toLowerCase();
    if (!host.includes('.') || host === 'localhost') return false;
    if (isSearchRedirectHost(host)) return false;
    if (/^(10\.|127\.|0\.|169\.254\.|192\.168\.)/.test(host)) return false;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(host)) return false;
    return true;
  } catch {
    return false;
  }
}

function asCategory(value: unknown): ProductCategory | null {
  const raw = cleanText(value, 60);
  return (OSINT_CATEGORIES as string[]).includes(raw) ? (raw as ProductCategory) : null;
}

function asDocumentType(value: unknown): DocumentType {
  const raw = cleanText(value, 60);
  return (DOCUMENT_TYPES as string[]).includes(raw) ? (raw as DocumentType) : 'Datasheet';
}

function asSourceLanguage(value: unknown): OsintLookupDraft['sourceLanguage'] {
  const raw = cleanText(value, 10).toLowerCase();
  return (['en', 'ko', 'ja', 'de', 'zh'] as string[]).includes(raw)
    ? (raw as OsintLookupDraft['sourceLanguage'])
    : 'en';
}

/**
 * Turn whatever the model returned into a dossier-shaped draft this server is
 * willing to show and store. Anything unverifiable is dropped rather than
 * softened: a field the model could not source simply is not in the preview.
 */
export function normalizeLookupDraft(raw: unknown): OsintLookupDraft | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const input = raw as Record<string, unknown>;

  const modelNumber = cleanText(input.modelNumber, 80);
  const name = cleanText(input.name, 200);
  const manufacturer = cleanText(input.manufacturer, 120);
  const category = asCategory(input.category);

  if (!modelNumber || !name || !manufacturer || !category) return null;

  const specsInput = Array.isArray(input.specs) ? input.specs : [];
  const specs: ProductSpec[] = [];
  for (const entry of specsInput.slice(0, 24)) {
    if (!entry || typeof entry !== 'object') continue;
    const row = entry as Record<string, unknown>;
    const value = cleanText(row.value, 80);
    const labelEn = cleanText(row.labelEn, 90);
    const labelKo = cleanText(row.labelKo, 90) || labelEn;
    if (!value || !labelEn) continue;
    // Models sometimes put the unit inside the value ("5\" (125 mm)") and also
    // in `unit`; the table appends the unit, so keep it only when the value does
    // not already express it. "8,500 RPM" as value + "RPM" would read twice.
    const rawUnit = cleanText(row.unit, 40);
    const unit = rawUnit && !value.toLowerCase().includes(rawUnit.toLowerCase()) ? rawUnit : '';
    specs.push({
      labelEn,
      labelKo,
      value,
      unit,
      sourceRef: cleanText(row.sourceRef, 140),
    });
  }

  const documentsInput = Array.isArray(input.documents) ? input.documents : [];
  const documents: ProductDocument[] = [];
  for (const entry of documentsInput.slice(0, 8)) {
    if (!entry || typeof entry !== 'object') continue;
    const doc = entry as Record<string, unknown>;
    const url = cleanText(doc.url, 500);
    if (!isPublicHttpUrl(url)) continue;
    documents.push({
      title: cleanText(doc.title, 160) || 'Official document',
      type: asDocumentType(doc.type),
      language: cleanText(doc.language, 30).toUpperCase() || 'EN',
      url,
      version: cleanText(doc.version, 40) || '—',
      permissionStatus: 'Link & Metadata Only',
    });
  }

  const sourceUrls = (Array.isArray(input.sourceUrls) ? input.sourceUrls : [])
    .map((url) => cleanText(url, 500))
    .filter((url) => isPublicHttpUrl(url))
    .slice(0, 6);

  const officialCandidate = cleanText(input.officialPageUrl, 500);
  const officialPageUrl = isPublicHttpUrl(officialCandidate)
    ? officialCandidate
    : sourceUrls[0] || '';

  const summaryEn = cleanText(input.summaryEn, 1200) || cleanText(input.summary, 1200);
  const summaryKo = cleanText(input.summaryKo, 1200) || summaryEn;
  if (!summaryEn) return null;

  // An image is only carried when it is a public http(s) URL; whether it really
  // loads is decided by the enrichment pass, never by the model's word.
  const imageCandidate = cleanText(input.imageUrl, 500);
  const imageUrl = imageCandidate && isPublicHttpUrl(imageCandidate) ? imageCandidate : '';

  const confidenceRaw = cleanText(input.confidence, 20).toLowerCase();
  const confidence: OsintLookupDraft['confidence'] =
    confidenceRaw === 'high' || confidenceRaw === 'low' ? confidenceRaw : 'medium';

  return {
    name,
    nameKo: cleanText(input.nameKo, 200) || name,
    manufacturer,
    brand: cleanText(input.brand, 120) || manufacturer,
    modelNumber,
    category,
    summaryEn,
    summaryKo,
    sourceLanguage: asSourceLanguage(input.sourceLanguage),
    hasSafetyWarning: Boolean(input.hasSafetyWarning),
    specs,
    documents,
    officialPageUrl,
    sourceUrls: officialPageUrl && !sourceUrls.includes(officialPageUrl)
      ? [officialPageUrl, ...sourceUrls].slice(0, 6)
      : sourceUrls,
    imageUrl: imageUrl || undefined,
    imageAttribution:
      imageUrl && cleanText(input.imageAttribution, 200)
        ? cleanText(input.imageAttribution, 200)
        : imageUrl
        ? 'Manufacturer product image, linked from the official page.'
        : undefined,
    caution: cleanText(input.caution, 400),
    confidence,
  };
}

/** A draft may be registered only if it carries enough sourced substance. */
export function draftIsRegisterable(draft: OsintLookupDraft): boolean {
  return Boolean(
    draft.modelNumber &&
      draft.manufacturer &&
      draft.name &&
      draft.officialPageUrl &&
      isPublicHttpUrl(draft.officialPageUrl) &&
      draft.specs.length >= 3
  );
}

export const LOOKUP_RESPONSE_SCHEMA = {
  type: Type.OBJECT,
  properties: {
    found: {
      type: Type.BOOLEAN,
      description: 'True only if an official source for this exact model identifier was found',
    },
    reason: {
      type: Type.STRING,
      description: 'Short explanation when found is false, otherwise empty string',
    },
    name: { type: Type.STRING, description: 'Official product name in English' },
    nameKo: { type: Type.STRING, description: 'Natural Korean product name preserving the model number' },
    manufacturer: { type: Type.STRING, description: 'Manufacturer company name' },
    brand: { type: Type.STRING, description: 'Brand name as printed by the manufacturer' },
    modelNumber: { type: Type.STRING, description: 'Exact model / part number as printed by the manufacturer' },
    category: {
      type: Type.STRING,
      description: `Exactly one of: ${OSINT_CATEGORIES.join(', ')}`,
    },
    summaryEn: { type: Type.STRING, description: 'Neutral English technical summary, max 400 characters' },
    summaryKo: { type: Type.STRING, description: 'Neutral Korean technical summary, max 400 characters' },
    sourceLanguage: { type: Type.STRING, description: 'One of: en, ko, ja, de, zh' },
    hasSafetyWarning: {
      type: Type.BOOLEAN,
      description: 'True when electrical ratings, pressure, laser or other safety limits appear',
    },
    specs: {
      type: Type.ARRAY,
      description: 'Core technical specifications as printed on official pages',
      items: {
        type: Type.OBJECT,
        properties: {
          labelEn: { type: Type.STRING },
          labelKo: { type: Type.STRING },
          value: { type: Type.STRING, description: 'Numeric or short factual value, units preserved' },
          unit: { type: Type.STRING },
          sourceRef: { type: Type.STRING, description: 'Which official page/document states this' },
        },
        required: ['labelEn', 'labelKo', 'value', 'sourceRef'],
      },
    },
    documents: {
      type: Type.ARRAY,
      description:
        'Exact original manual, datasheet, parts list or catalog files for this model as printed on the manufacturer site. Prefer direct PDF URLs seen in the research results. Never a guess and never a search redirect.',
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING, description: 'Document title as printed, or the file name' },
          type: { type: Type.STRING, description: 'User Manual, Datasheet, Installation Guide, Parts List or Safety Sheet' },
          language: { type: Type.STRING },
          url: { type: Type.STRING, description: 'Full https URL of the PDF file' },
          version: { type: Type.STRING },
        },
        required: ['title', 'type', 'language', 'url', 'version'],
      },
    },
    officialPageUrl: {
      type: Type.STRING,
      description:
        'The exact manufacturer page for THIS model, including the path or query the site uses for the product (for example .../products/angle-grinders/dga504z or ...?event=tool&id=3205). Never the domain root and never a search redirect. Empty string only when no product page was seen.',
    },
    productPageCandidates: {
      type: Type.ARRAY,
      description:
        'Up to six exact manufacturer product-page URLs for this model that appeared in the research results, best first. Each must be a full URL on the manufacturer domain, never a search engine link or a domain root.',
      items: { type: Type.STRING },
    },
    imageCandidates: {
      type: Type.ARRAY,
      description:
        'Up to four full https URLs of the official product image for this model (og:image or the main product photo on the manufacturer page). Empty when none was seen.',
      items: { type: Type.STRING },
    },
    sourceUrls: {
      type: Type.ARRAY,
      description: 'Up to six manufacturer-owned URLs the facts came from; never search-engine redirect links',
      items: { type: Type.STRING },
    },
    confidence: { type: Type.STRING, description: 'high, medium or low' },
    caution: {
      type: Type.STRING,
      description: 'What could not be confirmed, or what the reader must check',
    },
  },
  required: [
    'found',
    'name',
    'nameKo',
    'manufacturer',
    'brand',
    'modelNumber',
    'category',
    'summaryEn',
    'summaryKo',
    'sourceLanguage',
    'hasSafetyWarning',
    'specs',
    'documents',
    'officialPageUrl',
    'productPageCandidates',
    'imageCandidates',
    'sourceUrls',
    'confidence',
    'caution',
  ],
};

/** Step 1: grounded research with Google Search, before any structuring. */
export function buildResearchPrompt(query: string, languageName: string): string {
  return `You are the open-source product intelligence desk of 82SHOPS, a free public-interest product dossier archive.

A visitor searched for this model identifier and the catalog has no dossier for it:
"${query}"

Use Google Search to find the manufacturer's own pages (product page, datasheet, manual, technical support library) and accredited certification registries for this exact model.

Rules:
- Prefer the manufacturer's official domain and its regional subsidiaries. Distributors, marketplaces, forums and blogs may only help you locate the official page; never treat their numbers as authoritative.
- Confirm the model identifier exactly. Many models differ by one character or by a regional suffix (e.g. DHP486Z vs XPH14Z, FMTIW2F12 vs 2962-20); say which one you found.
- Report only facts printed in those official sources: product name, manufacturer, brand, model number, category, core specifications with exact values and units, and links to official manuals/datasheets.
- If the identifier is ambiguous, looks like a random word, or you cannot reach an official source, say so plainly instead of guessing. Never invent specifications, certifications or URLs.
- Never copy manual text; you may quote short factual values and cite the page.
- Cite only the manufacturer's own URLs (for example makita.com, omron.com, fluke.com). Never cite search-engine or grounding redirect links such as vertexaisearch.cloud.google.com or google.com/url: if you cannot confirm the exact manufacturer URL, leave it out rather than citing a redirect.

Two things must be traced to their last character, because a reader will click them:
1. PRODUCT PAGE: open the manufacturer's own page for this exact model and write its full URL, path and query included (site search, category list and the model's product detail page are fine; the site root is not). If the model has several regional pages, give each full URL.
2. DOCUMENTS AND IMAGE: find the original manual, datasheet, parts list or catalog file for this model and the product photo on the product page. Write each one's full URL exactly as the manufacturer site prints it, including the .pdf file name. Do not shorten, translate or rebuild a URL from a pattern: a link you did not see is a link you must not write.

Finish the note with an "URLS" block that lists, one per line: "PAGE: <full url>" for each product page, "DOC: <full url> | <type> | <language>" for each manual or datasheet, and "IMAGE: <full url>" for the product photo, followed by a Korean rendering of the product name and summary.`; 
}

export const LOOKUP_SYSTEM_INSTRUCTION = `You structure product OSINT research into a dossier draft for 82SHOPS.
Rules:
1. Extract ONLY what the research note supports from official sources. Never add a specification, certification, model variant or URL that is not in the note.
2. Preserve exact model identifiers, part numbers and engineering units (mm, VDC, A, N·m, Hz, °C, IP67, kN).
3. Classify currency strictly as one of: ${OSINT_CATEGORIES.join(', ')}.
4. Set found=false when the note does not identify one specific product with at least one official source.
5. officialPageUrl must be the manufacturer's own page for this exact model, with its full path or query; a domain root or a site home page is not a product page and must not be used.
6. Copy document and image URLs character for character from the note's URLS block. Never complete a URL from a pattern, and never put a search-engine or grounding redirect into any URL field.
7. Keep summaries factual and short (max 400 characters each). Put remaining doubt in "caution".`; 

/** ID for the new dossier: readable, URL-safe, and never a reserved seed id. */
export function dossierIdFor(draft: OsintLookupDraft, suffix?: string): string {
  const base = `${draft.manufacturer}-${draft.modelNumber}`
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
    .slice(0, 64)
    .replace(/-+$/g, '');

  const tail = suffix || '';
  let candidate = (base || `model-${randomBytes(3).toString('hex')}`) + (tail ? `-${tail}` : '');
  if (candidate.length < 3) candidate = `model-${randomBytes(3).toString('hex')}`;
  if (SEED_PRODUCT_ID_SET.has(candidate)) candidate = `${candidate}-${randomBytes(2).toString('hex')}`;
  return candidate.slice(0, 96);
}

/** Short random suffix used when a readable ID is already taken. */
export function idSuffix(): string {
  return randomBytes(3).toString('hex');
}

interface DraftTokenPayload {
  v: 1;
  exp: number;
  query: string;
  draft: OsintLookupDraft;
}

function signingKey(): string | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === 'MY_GEMINI_API_KEY' || key.length < 8) return null;
  return createHmac('sha256', key).update('82shops-osint-draft-token').digest('hex');
}

function base64url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function fromBase64url(input: string): string | null {
  try {
    return Buffer.from(input, 'base64url').toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Sign a validated preview so the registration endpoint can trust the draft it
 * receives back without storing per-visitor server state. The signature key is
 * derived from the deployment's own API key, so nothing new has to be managed.
 */
export function signDraftToken(query: string, draft: OsintLookupDraft): string | null {
  const key = signingKey();
  if (!key) return null;
  const payload: DraftTokenPayload = {
    v: 1,
    exp: Date.now() + DRAFT_TOKEN_TTL_MS,
    query,
    draft,
  };
  const body = base64url(JSON.stringify(payload));
  const signature = createHmac('sha256', key).update(body).digest('base64url');
  return `${body}.${signature}`;
}

export type DraftTokenResult =
  | { ok: true; query: string; draft: OsintLookupDraft }
  | { ok: false; reason: 'invalid' | 'expired' | 'unconfigured' };

export function verifyDraftToken(token: unknown): DraftTokenResult {
  const key = signingKey();
  if (!key) return { ok: false, reason: 'unconfigured' };
  if (typeof token !== 'string' || token.length < 24 || token.length > 20000) {
    return { ok: false, reason: 'invalid' };
  }
  const [body, signature] = token.split('.');
  if (!body || !signature) return { ok: false, reason: 'invalid' };

  const expected = createHmac('sha256', key).update(body).digest('base64url');
  const given = Buffer.from(signature);
  const want = Buffer.from(expected);
  if (given.length !== want.length || !timingSafeEqual(given, want)) {
    return { ok: false, reason: 'invalid' };
  }

  const decoded = fromBase64url(body);
  if (!decoded) return { ok: false, reason: 'invalid' };

  let payload: DraftTokenPayload;
  try {
    payload = JSON.parse(decoded) as DraftTokenPayload;
  } catch {
    return { ok: false, reason: 'invalid' };
  }
  if (payload?.v !== 1 || typeof payload.exp !== 'number' || !payload.draft) {
    return { ok: false, reason: 'invalid' };
  }
  if (payload.exp < Date.now()) return { ok: false, reason: 'expired' };

  const draft = normalizeLookupDraft(payload.draft);
  if (!draft) return { ok: false, reason: 'invalid' };
  return { ok: true, query: cleanText(payload.query, 120), draft };
}

export interface BuiltRecord {
  fields: Record<string, unknown>;
}

/**
 * The Firestore document for a registered preview. It is stored in the same
 * shape as every other dossier, marked as an unreviewed AI-extracted draft so
 * the record never presents itself as verified, and owned by a non-seed
 * contributor id so the seed protection rules keep working unchanged.
 */
export function buildRecordFromDraft(draft: OsintLookupDraft, id: string): BuiltRecord {
  const now = new Date().toISOString();
  const today = now.slice(0, 10);

  const fields: Record<string, unknown> = {
    id,
    name: draft.name,
    nameKo: draft.nameKo,
    manufacturer: draft.manufacturer,
    brand: draft.brand,
    modelNumber: draft.modelNumber,
    category: draft.category,
    summaryEn: draft.summaryEn,
    summaryKo: draft.summaryKo,
    sourceLanguage: draft.sourceLanguage,
    specs: draft.specs,
    officialPageUrl: draft.officialPageUrl,
    documents: draft.documents,
    imageUrl: draft.imageUrl,
    imageAttribution: draft.imageAttribution,
    sourceName: 'Manufacturer official web (AI OSINT lookup)',
    sourceUrl: draft.officialPageUrl || draft.sourceUrls[0] || '',
    licenseNote:
      'AI OSINT 초안: 출처 링크와 서지 메타데이터만 제공하며 원문은 복제하지 않습니다. / AI OSINT draft: source links and bibliographic metadata only, never a reproduction of the original.',
    lastVerifiedDate: today,
    infoStatus: 'unverified',
    aiTranslationMeta: {
      translatedTo: 'ko',
      generatedAt: today,
      reviewStatus: 'unreviewed_ai_draft',
      hasSafetyWarning: draft.hasSafetyWarning,
    },
    relatedModels: [],
    partNumbers: [],
    sourceUrls: draft.sourceUrls,
    contributorId: 'ai-osint-desk',
    contributorName: '82SHOPS AI OSINT (unreviewed)',
    createdAt: now,
    updatedAt: now,
  };

  return { fields };
}
