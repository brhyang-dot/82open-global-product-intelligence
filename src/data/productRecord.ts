import type {
  AiTranslationMeta,
  InformationStatus,
  ProductCategory,
  ProductDossier,
  ProductDocument,
  ProductSpec,
} from '../types';

/** Anything that can appear as a timestamp coming from Firestore (client SDK or REST). */

export function toIsoDate(value: unknown, fallback = ''): string {
  if (!value) return fallback;
  if (typeof value === 'string') return value.slice(0, 10);
  if (typeof value === 'number') return new Date(value).toISOString().slice(0, 10);
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'object') {
    const candidate = value as { toDate?: () => Date; seconds?: number };
    if (typeof candidate.toDate === 'function') {
      return candidate.toDate().toISOString().slice(0, 10);
    }
    if (typeof candidate.seconds === 'number') {
      return new Date(candidate.seconds * 1000).toISOString().slice(0, 10);
    }
  }
  return fallback;
}

function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.map((v) => String(v)).slice(0, 12) : [];
}

function asSpecs(value: unknown): ProductSpec[] {
  return Array.isArray(value)
    ? (value as ProductSpec[]).slice(0, 25).filter((s) => s && typeof s === 'object')
    : [];
}

function asDocuments(value: unknown): ProductDocument[] {
  return Array.isArray(value)
    ? (value as ProductDocument[]).slice(0, 12).filter((d) => d && typeof d === 'object')
    : [];
}

const CATEGORIES: ProductCategory[] = [
  'industrial_components',
  'electronics_instruments',
  'tools_maintenance',
  'repair_parts',
  'it_digital',
  'home_appliance',
];

const STATUSES: InformationStatus[] = [
  'manufacturer_provided',
  'official_verified',
  'public_source',
  'community_reported',
  'unverified',
];

/**
 * Turn a raw `products/{id}` record (Firestore client SDK map or REST-decoded
 * plain object) into a fully typed dossier. Shared by the app and the server so
 * both render exactly the same fields.
 */
export function normalizeProductRecord(id: string, raw: Record<string, unknown>): ProductDossier {
  const category = CATEGORIES.includes(raw.category as ProductCategory)
    ? (raw.category as ProductCategory)
    : 'industrial_components';
  const infoStatus = STATUSES.includes(raw.infoStatus as InformationStatus)
    ? (raw.infoStatus as InformationStatus)
    : 'unverified';

  const meta = (raw.aiTranslationMeta || {}) as Partial<AiTranslationMeta>;

  return {
    id: String(raw.id || id),
    name: String(raw.name || ''),
    nameKo: String(raw.nameKo || raw.name || ''),
    manufacturer: String(raw.manufacturer || ''),
    brand: String(raw.brand || ''),
    modelNumber: String(raw.modelNumber || ''),
    gtin: raw.gtin ? String(raw.gtin) : undefined,
    partNumbers: asStringArray(raw.partNumbers),
    category,
    summaryEn: String(raw.summaryEn || ''),
    summaryKo: String(raw.summaryKo || ''),
    sourceLanguage: (raw.sourceLanguage as ProductDossier['sourceLanguage']) || 'en',
    specs: asSpecs(raw.specs),
    officialPageUrl: String(raw.officialPageUrl || ''),
    documents: asDocuments(raw.documents),
    sourceName: String(raw.sourceName || ''),
    sourceUrl: String(raw.sourceUrl || ''),
    licenseNote: String(raw.licenseNote || ''),
    lastVerifiedDate: String(raw.lastVerifiedDate || toIsoDate(raw.updatedAt)),
    infoStatus,
    aiTranslationMeta: {
      translatedTo: String(meta.translatedTo || 'ko'),
      generatedAt: String(meta.generatedAt || toIsoDate(raw.createdAt)),
      reviewStatus:
        meta.reviewStatus === 'reviewed' || meta.reviewStatus === 'human_authored'
          ? meta.reviewStatus
          : 'unreviewed_ai_draft',
      hasSafetyWarning: Boolean(meta.hasSafetyWarning),
    },
    relatedModels: asStringArray(raw.relatedModels),
    certifications: Array.isArray(raw.certifications)
      ? (raw.certifications as ProductDossier['certifications'])
      : undefined,
    errorCodes: Array.isArray(raw.errorCodes)
      ? (raw.errorCodes as ProductDossier['errorCodes'])
      : undefined,
    imageUrl: raw.imageUrl ? String(raw.imageUrl) : undefined,
    imageAttribution: raw.imageAttribution ? String(raw.imageAttribution) : undefined,
    recalls: Array.isArray(raw.recalls) ? (raw.recalls as ProductDossier['recalls']) : undefined,
    recallCount: typeof raw.recallCount === 'number' ? raw.recallCount : undefined,
    lastRecallSyncAt: raw.lastRecallSyncAt ? String(raw.lastRecallSyncAt) : undefined,
    contributorId: String(raw.contributorId || ''),
    contributorName: String(raw.contributorName || 'Community'),
    isSeed: false,
  };
}
