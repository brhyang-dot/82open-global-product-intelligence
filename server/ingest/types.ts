/**
 * The normalized record every recall source is mapped onto.
 *
 * Design rule: a field is only present when the source actually published it.
 * Nothing is inferred silently — a model number guessed from prose carries
 * `modelFromText: true`, and a barcode that fails the GS1 Mod-10 check is
 * dropped rather than stored as an identifier.
 */
import type { UILanguage } from '../../src/types';

export type RecallSourceId =
  | 'eu_safety_gate'
  | 'us_cpsc'
  | 'us_nhtsa'
  | 'ca_recalls'
  | 'uk_opss'
  | 'kr_safetykorea'
  | 'kr_car'
  | 'openfda';

export const RECALL_SOURCES: RecallSourceId[] = [
  'eu_safety_gate',
  'us_cpsc',
  'us_nhtsa',
  'ca_recalls',
  'uk_opss',
  'kr_safetykorea',
  'kr_car',
  'openfda',
];

export type RecallMatchState = 'matched' | 'probable' | 'unmatched';

export interface RecallImage {
  url: string;
  caption?: string;
}

export interface RecallProduct {
  /** Generic product name as published (e.g. "Stair gate"). */
  name: string;
  /** Trade name / original-language name when the source gives both. */
  nameOriginal?: string;
  brand?: string;
  /** Primary model number, normalized for comparison. */
  model?: string;
  /** Every model number the source lists (base model + derivatives). */
  models?: string[];
  /** True when `model` was extracted from prose, not from a model field. */
  modelFromText?: boolean;
  batch?: string;
  /** GTIN/EAN/UPC digits that passed the Mod-10 check. */
  barcode?: string;
  categorySource?: string;
  description?: string;
  units?: string;
  images: RecallImage[];
  /** Marketplaces the source names as sales channels. */
  onlineTraders?: string[];
  /** "Sold at" sentence as published (CPSC gives retailer and date range here). */
  soldAt?: string;
  /** Countries of manufacture the source lists. */
  manufacturerCountries?: string[];
}

export interface RecallHazard {
  riskTypes: string[];
  danger: string;
  injuries?: string;
  /** Source risk level, e.g. "Serious risk". */
  level?: string;
}

export interface RecallMeasure {
  operator?: string;
  measure: string;
  effectiveDate?: string;
}

export interface RecallMatch {
  key: 'gtin' | 'model_brand' | 'model' | 'brand' | 'none';
  value: string;
  confidence: number;
  dossierId: string | null;
  state: RecallMatchState;
}

export interface RecallTranslation {
  title: string;
  summary: string;
  generatedAt: string;
  reviewStatus: 'unreviewed_ai_draft';
}

export interface RecallRecord {
  recallId: string;
  source: RecallSourceId;
  sourceRecordId: string;
  sourceUrl: string;
  sourceLanguage: 'en' | 'ko';
  /** Publication date of the alert, YYYY-MM-DD. */
  publishedAt: string;
  jurisdiction: 'EU' | 'US' | 'KR' | 'CA' | 'UK';
  notifyingCountry?: string;
  countryOfOrigin?: string;
  /** Headline in the source language (used when no translation exists). */
  title: string;
  /** One-paragraph neutral summary in the source language. */
  summary: string;
  product: RecallProduct;
  hazard: RecallHazard;
  measures: RecallMeasure[];
  /** What the consumer is told to do, if the source says it. */
  consumerAction?: string;
  /** Standards and regulations quoted by the source (EN 1930, REACH, ...). */
  legalBasis: string[];
  status: 'open' | 'closed';
  match: RecallMatch;
  translations?: Partial<Record<UILanguage, RecallTranslation>>;
  provenance: {
    fetchedAt: string;
    feedUrl: string;
    dataset?: string;
    /** Identifier used by the source for the detail view, when it has none in the URL. */
    sourceDetailId?: string;
  };
  /** sha256 of the normalized content, used to skip unchanged records. */
  contentHash?: string;
  firstSeenAt?: string;
  updatedAt?: string;
}

export interface SourceRunResult {
  source: RecallSourceId;
  feedUrl: string;
  fetched: number;
  parsed: number;
  created: number;
  updated: number;
  skipped: number;
  matched: number;
  probable: number;
  unmatched: number;
  translated: number;
  productsTouched: string[];
  errors: string[];
  durationMs: number;
  /** Present in dry-run: the normalized records, so they can be inspected. */
  records?: RecallRecord[];
}

export interface IngestReport {
  dryRun: boolean;
  startedAt: string;
  finishedAt: string;
  window: { from: string; to: string };
  sourceTokenPresent: boolean;
  results: SourceRunResult[];
  totals: {
    fetched: number;
    parsed: number;
    created: number;
    updated: number;
    skipped: number;
    matched: number;
    probable: number;
    unmatched: number;
    translated: number;
  };
}

export interface IngestState {
  source: string;
  cursor?: string;
  lastRunAt?: string;
  lastHash?: string;
  counters?: Record<string, number>;
  lastResult?: Record<string, unknown>;
}
