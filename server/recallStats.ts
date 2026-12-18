/**
 * Aggregation of the published recall records into the numbers shown on `/stats`.
 *
 * This is the part a copy of the source feed cannot produce: the same 177 records,
 * counted. Nothing is estimated and nothing is fetched while a page renders — the
 * caller hands in the records it already has, so the hub cannot disagree with the
 * alert pages it links to.
 *
 * Two honest limits are carried in the result instead of being hidden:
 *  - a Korean record publishes a recall type where an EU/US record publishes a
 *    product category, so the two are counted in separate series;
 *  - a record whose source gives no hazard word is counted as "not stated"
 *    rather than being spread across the known hazards.
 */
import type { RecallRecord } from './ingest/types';
import {
  RECALL_SOURCE_META,
  RECALL_SOURCE_ORDER,
  countryLabel,
  hazardKeys,
  hazardLabel,
  isRecallTypeValue,
  notifyingCountryKey,
  originCountryKey,
  recallTypeLabel,
  sourceLabel,
  type Label,
} from '../src/data/recallLabels';
import { RECALL_GROUP_META, RECALL_GROUP_ORDER, recallGroupOf, type RecallGroupId } from '../src/data/recallGroups';

export interface StatRow {
  key: string;
  label: Label;
  count: number;
  /** Present when a page in this site lists every record behind the number. */
  href?: string;
}

export interface TrendRow {
  /** `YYYY-MM` for months, `YYYY-MM-DD` for days. */
  key: string;
  count: number;
}

export interface AgencyRow {
  id: string;
  label: Label;
  count: number;
  url: string;
}

export interface RecallStats {
  generatedAt: string;
  total: number;
  sources: StatRow[];
  hazards: StatRow[];
  /** Records whose source published no hazard word (mostly Korea). */
  hazardsUnstated: number;
  categories: StatRow[];
  recallTypes: StatRow[];
  countries: StatRow[];
  /** Records with no notifying country in the source. */
  countriesUnstated: number;
  origins: StatRow[];
  originsUnstated: number;
  brands: StatRow[];
  brandCount: number;
  months: TrendRow[];
  days: TrendRow[];
  publishedFrom: string;
  publishedTo: string;
  identifiers: { models: number; barcodes: number; brands: number };
  agencies: AgencyRow[];
  /** Alerts the site has joined to a dossier in its own catalogue. */
  matchedDossiers: number;
}

/** Minimum alerts before a brand hub is a page worth visiting (see recallSeo). */
const BRAND_HUB_MIN = 3;

function slug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

function top(rows: StatRow[], limit: number): StatRow[] {
  return [...rows].sort((a, b) => b.count - a.count || a.key.localeCompare(b.key)).slice(0, limit);
}

function dayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** Last `count` calendar days ending on `end` (inclusive), oldest first. */
function daySeries(counts: Map<string, number>, end: string, count: number): TrendRow[] {
  const out: TrendRow[] = [];
  const endDate = new Date(`${end}T00:00:00Z`);
  for (let i = count - 1; i >= 0; i -= 1) {
    const day = new Date(endDate);
    day.setUTCDate(endDate.getUTCDate() - i);
    const key = dayKey(day);
    out.push({ key, count: counts.get(key) || 0 });
  }
  return out;
}

/** Last `count` calendar months ending on the month of `end`, oldest first. */
function monthSeries(counts: Map<string, number>, end: string, count: number): TrendRow[] {
  const out: TrendRow[] = [];
  const [year, month] = end.slice(0, 7).split('-').map(Number);
  for (let i = count - 1; i >= 0; i -= 1) {
    const date = new Date(Date.UTC(year, month - 1 - i, 1));
    const key = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    out.push({ key, count: counts.get(key) || 0 });
  }
  return out;
}

export function computeRecallStats(records: RecallRecord[]): RecallStats {
  const sourceCounts = new Map<string, number>();
  const hazardCounts = new Map<string, { count: number; published: string }>();
  const groupCounts = new Map<RecallGroupId, number>();
  const recallTypeCounts = new Map<string, number>();
  const countryCounts = new Map<string, { count: number; published: string }>();
  const originCounts = new Map<string, { count: number; published: string }>();
  const brandCounts = new Map<string, { count: number; published: string }>();
  const dayCounts = new Map<string, number>();
  const monthCounts = new Map<string, number>();

  let hazardsUnstated = 0;
  let countriesUnstated = 0;
  let originsUnstated = 0;
  let models = 0;
  let barcodes = 0;
  let matchedDossiers = 0;
  let publishedFrom = '';
  let publishedTo = '';

  for (const record of records) {
    sourceCounts.set(record.source, (sourceCounts.get(record.source) || 0) + 1);

    const hazards = hazardKeys(record.hazard.riskTypes);
    if (!hazards.length) hazardsUnstated += 1;
    for (const key of hazards) {
      const row = hazardCounts.get(key) || { count: 0, published: record.hazard.riskTypes[0] || key };
      row.count += 1;
      hazardCounts.set(key, row);
    }

    const rawCategory = record.product.categorySource;
    if (rawCategory && isRecallTypeValue(rawCategory)) {
      recallTypeCounts.set(rawCategory, (recallTypeCounts.get(rawCategory) || 0) + 1);
    }

    const group = recallGroupOf(record);
    groupCounts.set(group, (groupCounts.get(group) || 0) + 1);

    const countryKeyValue = notifyingCountryKey(record.notifyingCountry || record.jurisdiction);
    if (countryKeyValue) {
      const row = countryCounts.get(countryKeyValue) || {
        count: 0,
        published: record.notifyingCountry || record.jurisdiction,
      };
      row.count += 1;
      countryCounts.set(countryKeyValue, row);
    } else {
      countriesUnstated += 1;
    }

    const originKey = originCountryKey(record.countryOfOrigin);
    if (originKey) {
      const row = originCounts.get(originKey) || { count: 0, published: record.countryOfOrigin || originKey };
      row.count += 1;
      originCounts.set(originKey, row);
    } else {
      originsUnstated += 1;
    }

    const brand = (record.product.brand || '').trim();
    if (brand) {
      const key = slug(brand);
      if (key) {
        const row = brandCounts.get(key) || { count: 0, published: brand };
        row.count += 1;
        brandCounts.set(key, row);
      }
    }

    if (record.product.model || record.product.models?.length) models += 1;
    if (record.product.barcode) barcodes += 1;
    if (record.match.dossierId) matchedDossiers += 1;

    const published = record.publishedAt.slice(0, 10);
    if (published) {
      dayCounts.set(published, (dayCounts.get(published) || 0) + 1);
      monthCounts.set(published.slice(0, 7), (monthCounts.get(published.slice(0, 7)) || 0) + 1);
      if (!publishedFrom || published < publishedFrom) publishedFrom = published;
      if (!publishedTo || published > publishedTo) publishedTo = published;
    }
  }

  const sources: StatRow[] = RECALL_SOURCE_ORDER.map((id) => ({
    key: id,
    label: sourceLabel(id),
    count: sourceCounts.get(id) || 0,
  }));

  const hazards: StatRow[] = top(
    Array.from(hazardCounts.entries()).map(([key, row]) => ({
      key,
      label: hazardLabel(key, row.published),
      count: row.count,
      href: `/recall?risk=${encodeURIComponent(row.published)}`,
    })),
    10
  );

  // The public chart is the cross-source product group (see recallGroups.ts):
  // eight authorities publish eight different classifications, and counting
  // those raw strings side by side splits one topic into dozens of rows.
  const categories: StatRow[] = RECALL_GROUP_ORDER.map((id) => ({
    key: id,
    label: RECALL_GROUP_META[id],
    count: groupCounts.get(id) || 0,
    href: `/recall?group=${id}`,
  }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));


  const recallTypes: StatRow[] = Array.from(recallTypeCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([published, count]) => ({
      key: slug(published),
      label: recallTypeLabel(published),
      count,
    }));

  const countries: StatRow[] = top(
    Array.from(countryCounts.entries()).map(([key, row]) => ({
      key,
      label: countryLabel(key, row.published),
      count: row.count,
    })),
    10
  );

  const origins: StatRow[] = top(
    Array.from(originCounts.entries()).map(([key, row]) => ({
      key,
      label: countryLabel(key, row.published),
      count: row.count,
    })),
    10
  );

  const brands: StatRow[] = top(
    Array.from(brandCounts.entries()).map(([key, row]) => ({
      key,
      label: { ko: row.published, en: row.published },
      count: row.count,
      ...(row.count >= BRAND_HUB_MIN ? { href: `/recall/brand/${encodeURIComponent(key)}` } : {}),
    })),
    10
  );

  const agencies: AgencyRow[] = RECALL_SOURCE_ORDER.map((id) => ({
    id,
    label: sourceLabel(id),
    count: sourceCounts.get(id) || 0,
    url: RECALL_SOURCE_META[id]?.url || '',
  }));

  return {
    generatedAt: new Date().toISOString(),
    total: records.length,
    sources,
    hazards,
    hazardsUnstated,
    categories,
    recallTypes,
    countries,
    countriesUnstated,
    origins,
    originsUnstated,
    brands,
    brandCount: brandCounts.size,
    months: monthSeries(monthCounts, publishedTo || dayKey(new Date()), 6),
    days: daySeries(dayCounts, publishedTo || dayKey(new Date()), 14),
    publishedFrom,
    publishedTo,
    identifiers: { models, barcodes, brands: brandCounts.size },
    agencies,
    matchedDossiers,
  };
}
