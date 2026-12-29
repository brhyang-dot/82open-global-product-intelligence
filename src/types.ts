/**
 * Interface languages. Korean is the default and lives at `/`; every other
 * language lives under its own path prefix (`/en`, `/ja`, `/zh`, `/es`, `/de`).
 * `ja|zh|es|de` bodies are AI translation drafts cached per product.
 */
export type UILanguage = 'ko' | 'en' | 'ja' | 'zh' | 'es' | 'de';

/** Languages whose dossier text is produced by the AI translation layer. */
export type AiTranslationLanguage = 'ja' | 'zh' | 'es' | 'de';

/** Top-level destinations. Each maps to a real, crawlable path (see src/router.ts). */
export type AppView =
  | 'catalog'
  | 'submit'
  | 'compare'
  | 'methodology'
  | 'knowledge'
  | 'privacy'
  | 'terms'
  | 'rights'
  | 'admin'
  | 'recall'
  | 'directBuy'
  | 'stats'
  | 'check'
  | 'notfound';

export type ProductCategory =
  | 'industrial_components'
  | 'electronics_instruments'
  | 'tools_maintenance'
  | 'repair_parts'
  | 'it_digital'
  | 'home_appliance';

export type InformationStatus =
  | 'manufacturer_provided'
  | 'official_verified'
  | 'public_source'
  | 'community_reported'
  | 'unverified';

export type DocumentType =
  | 'User Manual'
  | 'Datasheet'
  | 'Installation Guide'
  | 'Parts List'
  | 'Safety Sheet';

export type PermissionStatus =
  | 'Link & Metadata Only'
  | 'Open License'
  | 'Manufacturer Provided';

export interface ProductSpec {
  labelEn: string;
  labelKo: string;
  value: string;
  unit?: string;
  sourceRef: string;
}

export interface ProductDocument {
  title: string;
  type: DocumentType;
  language: string;
  url: string;
  version: string;
  permissionStatus: PermissionStatus;
}

export interface AiTranslationMeta {
  translatedTo: string;
  generatedAt: string;
  reviewStatus: 'reviewed' | 'unreviewed_ai_draft' | 'human_authored';
  hasSafetyWarning: boolean;
}

export interface CertificationRecord {
  body: string;
  certificateNumber: string;
  sourceUrl: string;
}

export interface ProductDossier {
  id: string;
  name: string;
  nameKo: string;
  manufacturer: string;
  brand: string;
  modelNumber: string;
  gtin?: string;
  partNumbers: string[];
  category: ProductCategory;
  summaryEn: string;
  summaryKo: string;
  sourceLanguage: 'en' | 'ko' | 'ja' | 'de' | 'zh';
  specs: ProductSpec[];
  officialPageUrl: string;
  documents: ProductDocument[];
  sourceName: string;
  sourceUrl: string;
  licenseNote: string;
  lastVerifiedDate: string;
  infoStatus: InformationStatus;
  aiTranslationMeta: AiTranslationMeta;
  relatedModels: string[];
  certifications?: CertificationRecord[];
  errorCodes?: { code: string; meaningEn: string; meaningKo: string }[];
  imageUrl?: string;
  imageAttribution?: string;
  /** Recall summaries joined by the ingest pipeline (see server/ingest). */
  recalls?: ProductRecallLink[];
  recallCount?: number;
  lastRecallSyncAt?: string;
  contributorId: string;
  contributorName: string;
  isSeed?: boolean;
}

/** One recall attached to a dossier; the product page renders these as a block. */
export interface ProductRecallLink {
  recallId: string;
  source: string;
  publishedAt: string;
  headline: string;
  riskLevel?: string;
  matchState: 'matched' | 'probable' | 'unmatched';
  confidence: number;
  sourceUrl: string;
  brand?: string;
  model?: string;
}

export type ReportType =
  | 'spec_error'
  | 'broken_link'
  | 'model_mismatch'
  | 'translation_error'
  | 'missing_manual';

export interface CorrectionReport {
  id: string;
  productId: string;
  productName: string;
  reportType: ReportType;
  fieldTarget: string;
  description: string;
  suggestedValue?: string;
  evidenceUrl?: string;
  status: 'open' | 'resolved' | 'dismissed';
  reporterId: string;
  reporterName: string;
  createdAtText: string;
}

export interface OwnershipClaim {
  id: string;
  productId: string;
  companyName: string;
  officialDomain: string;
  contactEmail: string;
  notes?: string;
  status: 'pending' | 'approved' | 'rejected';
  claimantId: string;
  createdAtText: string;
}

export interface SavedProduct {
  productId: string;
  productName: string;
  modelNumber: string;
}

/**
 * What the AI OSINT desk returns for a model that is not in the catalog yet:
 * a preview the visitor confirms before anything is published. The server
 * validates and signs this draft, so the browser can only register what the
 * model actually found and the server re-checked.
 */
export interface OsintLookupDraft {
  name: string;
  nameKo: string;
  manufacturer: string;
  brand: string;
  modelNumber: string;
  category: ProductCategory;
  summaryEn: string;
  summaryKo: string;
  sourceLanguage: ProductDossier['sourceLanguage'];
  hasSafetyWarning: boolean;
  specs: ProductSpec[];
  /** Manuals / datasheets, only the ones that answered HTTP 200 as a PDF. */
  documents: ProductDocument[];
  officialPageUrl: string;
  sourceUrls: string[];
  /** Official product image that answered HTTP 200 as an image, when verified. */
  imageUrl?: string;
  imageAttribution?: string;
  caution: string;
  confidence: 'high' | 'medium' | 'low';
}

export interface OsintLookupResponse {
  found: boolean;
  query: string;
  draft?: OsintLookupDraft;
  /** False when the draft lacks a manufacturer URL or enough sourced specs. */
  registerable?: boolean;
  /** Server-signed, short-lived token that authorises one registration. */
  draftToken?: string;
  reason?: string;
  requestId?: string;
}
