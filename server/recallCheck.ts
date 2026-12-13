/**
 * "Is my product recalled?" — matching one typed identifier against every alert
 * this site has collected.
 *
 * The tool answers two different questions and must not blur them:
 *  - a *match*: the typed model, GTIN or brand is the one the alert names;
 *  - *no match in this dataset*: nothing here names it — which is not the same as
 *    "this product is safe", because the site holds what four authorities have
 *    published, not their whole databases. Every result therefore carries the
 *    count, the last publication date and the authorities that were compared.
 *
 * Matching happens on normalized text (NFKC, lower case, punctuation removed) so
 * "ZP-4620", "zp4620" and "ZP 4620" are one query, and Korean brand names match
 * the Korean records. A brand-only hit is reported as similar, never as a match:
 * a brand with seven alerts is not evidence that a particular model is recalled.
 */
import type { UILanguage } from '../src/types';
import { RECALL_SOURCE_META, RECALL_SOURCE_ORDER, labelIn, sourceLabel, type Label } from '../src/data/recallLabels';
import { langPrefix } from '../src/i18n/languages';
import type { RecallRecord } from './ingest/types';

export type CheckReason = 'gtin' | 'model' | 'brand' | 'name' | 'text';

export interface RecallCheckHit {
  recallId: string;
  title: string;
  summary: string;
  publishedAt: string;
  source: string;
  sourceLabel: string;
  sourceUrl: string;
  riskTypes: string[];
  brand?: string;
  model?: string;
  barcode?: string;
  matchState: 'matched' | 'probable' | 'unmatched';
  reason: CheckReason;
  score: number;
  path: string;
}

export interface RecallCheckAgency {
  id: string;
  label: Label;
  count: number;
  url: string;
}

export interface RecallCheckResult {
  query: string;
  checkedAt: string;
  state: 'match' | 'similar' | 'none';
  total: number;
  latest: string;
  agencies: RecallCheckAgency[];
  hits: RecallCheckHit[];
  /** True when the query looked like a GTIN, so the reader knows what was compared. */
  gtinQuery: boolean;
}

/** Scores at or above this are "the alert names this identifier". */
const MATCH_SCORE = 85;
/** Below this the hit is noise and is not shown at all. */
const MIN_HIT_SCORE = 45;

export function normalizeQueryText(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

function tokensOf(value: string): string[] {
  const normalized = normalizeQueryText(value);
  return normalized ? normalized.split(' ').filter(Boolean) : [];
}

function digitsOf(value: string): string {
  return (value || '').replace(/\D/g, '');
}

/** Letters and digits only, so "ZP 4620" and "zp-4620" are one identifier. */
function compact(value: string): string {
  return value
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

interface Scored {
  score: number;
  reason: CheckReason;
}

function scoreRecord(record: RecallRecord, query: string, qNorm: string, qTokens: string[], gtinQuery: boolean): Scored | null {
  const product = record.product;
  let best: Scored | null = null;
  const consider = (score: number, reason: CheckReason) => {
    if (!best || score > best.score) best = { score, reason };
  };

  if (gtinQuery) {
    const digits = digitsOf(query);
    const barcode = digitsOf(product.barcode || '');
    if (barcode && barcode === digits) consider(100, 'gtin');
    else if (barcode && digits.length >= 8 && (barcode.includes(digits) || digits.includes(barcode))) {
      consider(88, 'gtin');
    }
  }

  const qCompact = compact(qNorm);
  // A model number nearly always carries a digit. Without one the query is words,
  // and comparing it against model tokens produced matches like "motorcycle helmet"
  // to "BROW PIGMENT ... M-03/2" through a one-letter token.
  const qHasDigit = /[0-9]/.test(qCompact);
  if (qCompact.length >= 3) {
    const fromTitle = record.title.split(/\smodel\s/i)[1]?.trim();
    const models = Array.from(
      new Set([product.model, ...(product.models || []), fromTitle].filter(Boolean) as string[])
    );
    for (const model of models) {
      const modelNorm = normalizeQueryText(model);
      if (!modelNorm) continue;
      if (qHasDigit) {
        if (modelNorm === qNorm) consider(100, 'model');
        // Spacing and hyphens are typography, not identity: "ZP 4620" is "ZP4620".
        if (compact(modelNorm) === qCompact) consider(100, 'model');
      }
      const modelTokens = tokensOf(model).filter((token) => token.length >= 3);
      if (qHasDigit) {
        for (const token of modelTokens) {
          const tokenCompact = compact(token);
          if (tokenCompact.length >= 3 && tokenCompact === qCompact) consider(96, 'model');
          if (tokenCompact.length >= 4 && qCompact.includes(tokenCompact) && qTokens.length <= 3) {
            consider(82, 'model');
          }
          if (tokenCompact.length >= 4 && tokenCompact.startsWith(qCompact)) consider(70, 'model');
        }
      }
    }
    const sourceId = compact(record.sourceRecordId);
    if (sourceId && sourceId === qCompact) consider(88, 'text');
  }

  const brand = normalizeQueryText(product.brand || '');
  if (brand && qNorm) {
    if (brand === qNorm) consider(72, 'brand');
    else if (brand.length >= 3 && qNorm.length >= 3 && (brand.includes(qNorm) || qNorm.includes(brand))) {
      consider(56, 'brand');
    }
  }

  const names = [product.name, product.nameOriginal].filter(Boolean).join(' ');
  const nameNorm = normalizeQueryText(names);
  if (nameNorm && qNorm.length >= 3) {
    if (nameNorm === qNorm) consider(86, 'name');
    else if (nameNorm.includes(qNorm)) consider(75, 'name');
  }

  const haystack = normalizeQueryText(
    [
      record.title,
      record.summary,
      names,
      product.brand || '',
      product.model || '',
      (product.models || []).join(' '),
      product.barcode || '',
      product.categorySource || '',
      record.sourceRecordId,
    ].join(' ')
  );
  if (qTokens.length) {
    const present = qTokens.filter((token) => haystack.includes(token)).length;
    if (present === qTokens.length) consider(50, 'text');
    else if (qTokens.length >= 2 && present / qTokens.length >= 0.6) consider(34, 'text');
  }

  return best;
}

/** True when a query is best read as a barcode rather than as words. */
export function looksLikeGtin(query: string): boolean {
  const trimmed = query.trim();
  const digits = digitsOf(trimmed);
  if (digits.length < 8 || digits.length > 14) return false;
  return /^[\d\s\-]+$/.test(trimmed);
}

export function runRecallCheck(records: RecallRecord[], query: string, lang: UILanguage): RecallCheckResult {
  const trimmed = query.trim().slice(0, 120);
  const qNorm = normalizeQueryText(trimmed);
  const qTokens = tokensOf(trimmed).filter((token) => token.length >= 2);
  const gtinQuery = looksLikeGtin(trimmed);

  const scored: Array<{ record: RecallRecord; scored: Scored }> = [];
  for (const record of records) {
    const scoredRecord = scoreRecord(record, trimmed, qNorm, qTokens, gtinQuery);
    if (scoredRecord && scoredRecord.score >= MIN_HIT_SCORE) scored.push({ record, scored: scoredRecord });
  }

  scored.sort(
    (a, b) =>
      b.scored.score - a.scored.score ||
      (b.record.publishedAt || '').localeCompare(a.record.publishedAt || '')
  );

  const bestScore = scored[0]?.scored.score || 0;
  const state: RecallCheckResult['state'] = bestScore >= MATCH_SCORE ? 'match' : scored.length ? 'similar' : 'none';
  const latest = records.reduce((acc, record) => (record.publishedAt > acc ? record.publishedAt : acc), '');

  const sourceCounts = new Map<string, number>();
  for (const record of records) sourceCounts.set(record.source, (sourceCounts.get(record.source) || 0) + 1);

  const hits: RecallCheckHit[] = scored.slice(0, 12).map(({ record, scored: score }) => {
    const stored = record.translations?.[lang];
    const title = stored?.title || record.title;
    const summary = stored?.summary || record.summary;
    return {
      recallId: record.recallId,
      title,
      summary,
      publishedAt: record.publishedAt,
      source: record.source,
      sourceLabel: labelIn(sourceLabel(record.source), lang),
      sourceUrl: record.sourceUrl,
      riskTypes: record.hazard.riskTypes || [],
      brand: record.product.brand,
      model: record.product.model || record.product.models?.join(', '),
      barcode: record.product.barcode,
      matchState: record.match.state,
      reason: score.reason,
      score: score.score,
      path: `${langPrefix(lang)}/recall/${encodeURIComponent(record.recallId)}`,
    };
  });

  return {
    query: trimmed,
    checkedAt: new Date().toISOString(),
    state,
    total: records.length,
    latest,
    agencies: RECALL_SOURCE_ORDER.map((id) => ({
      id,
      label: sourceLabel(id),
      count: sourceCounts.get(id) || 0,
      url: RECALL_SOURCE_META[id]?.url || '',
    })),
    hits,
    gtinQuery,
  };
}
