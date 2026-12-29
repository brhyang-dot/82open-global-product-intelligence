/**
 * Server-side data layer for `/direct-buy`: loads both the existing recall
 * notices (EU Safety Gate cross-border rows) and the 소비자24 inspection rows
 * from Firestore, derives one table row per product, and answers the filter /
 * facet / sitemap questions the hub page and the API both ask.
 */
import {
  DIRECT_BUY_HUB_CATEGORIES,
  DIRECT_BUY_HUB_PLATFORMS,
  DIRECT_BUY_HUB_SUBSTANCES,
  directBuyCategoryLabel,
  directBuyPlatformIds,
  directBuyPlatformLabel,
  directBuyRowFromConsumer24,
  directBuyRowFromRecall,
  directBuySearchText,
  directBuySubstanceLabel,
  type DirectBuyRow,
} from '../src/data/directBuy';
import { listAllDirectBuyDocuments } from './ingest/directBuyStore';
import { serviceToken } from './ingest/fsRest';
import { listAllRecallDocuments } from './ingest/store';
import type { UILanguage } from '../src/types';

/** Minimum rows before a hub page is indexed and listed in the sitemap. */
export const DIRECT_BUY_HUB_MIN_RECORDS = 3;

/** Rows per server-rendered table and per API page. */
export const DIRECT_BUY_PAGE_SIZE = 50;

export interface DirectBuyFilter {
  platform?: string;
  substance?: string;
  category?: string;
  q?: string;
  /**
   * English-language pages show the English-origin records (EU Safety Gate…)
   * by default; `false` includes the Korean agency records (소비자24). Ignored on
   * the Korean page, which always lists everything.
   */
  englishOnly?: boolean;
}

export interface DirectBuyCounts {
  /** Every record in the set. */
  all: number;
  /** Records published in English. */
  english: number;
  /** Records published in Korean by a Korean agency (소비자24). */
  korean: number;
}

export interface DirectBuyFacetItem {
  key: string;
  count: number;
}

export interface DirectBuyFacets {
  platforms: DirectBuyFacetItem[];
  substances: DirectBuyFacetItem[];
  categories: DirectBuyFacetItem[];
}

let memo: { key: string; expiresAt: number; rows: DirectBuyRow[]; generatedAt: string } | null = null;

/** Every direct-buy row from both collections, newest first (60 s memo). */
export async function loadDirectBuyData(): Promise<{ rows: DirectBuyRow[]; generatedAt: string }> {
  const token = await serviceToken();
  if (!token) return { rows: [], generatedAt: new Date().toISOString() };
  const cacheKey = token.slice(-12);
  const now = Date.now();
  if (memo && memo.key === cacheKey && memo.expiresAt > now) {
    return { rows: memo.rows, generatedAt: memo.generatedAt };
  }

  const [recallRows, directRows] = await Promise.all([
    listAllRecallDocuments(token),
    listAllDirectBuyDocuments(token),
  ]);

  const rows: DirectBuyRow[] = [];
  for (const { record } of recallRows) {
    const row = directBuyRowFromRecall(record);
    if (row) rows.push(row);
  }
  for (const { record } of directRows) {
    rows.push(directBuyRowFromConsumer24(record));
  }
  rows.sort((a, b) => (b.publishedAt || '').localeCompare(a.publishedAt || '') || a.id.localeCompare(b.id));
  const generatedAt = new Date().toISOString();
  memo = { key: cacheKey, expiresAt: now + 60_000, rows, generatedAt };
  return { rows, generatedAt };
}

/** Drops the derived-row memo (after a direct-buy ingest). */
export function invalidateDirectBuyData(): void {
  memo = null;
}

export function filterDirectBuyRows(rows: DirectBuyRow[], filter: DirectBuyFilter): DirectBuyRow[] {
  let out = rows;
  if (filter.englishOnly) out = out.filter((row) => row.originalLang === 'en');
  if (filter.platform) out = out.filter((row) => row.platformIds.includes(filter.platform as string));
  if (filter.substance) out = out.filter((row) => row.substanceIds.includes(filter.substance as string));
  if (filter.category) out = out.filter((row) => row.categoryId === filter.category);
  const q = (filter.q || '').trim().toLowerCase();
  if (q) {
    const words = q.split(/\s+/).filter(Boolean);
    out = out.filter((row) => {
      const hay = directBuySearchText(row);
      return words.every((word) => hay.includes(word));
    });
  }
  return out;
}

/** Total / English-origin / Korean-agency record counts. */
export function directBuyCounts(rows: DirectBuyRow[]): DirectBuyCounts {
  let english = 0;
  for (const row of rows) if (row.originalLang === 'en') english += 1;
  return { all: rows.length, english, korean: rows.length - english };
}

/**
 * Scope default: an English-language page shows English-origin records only
 * unless the reader asks to include the Korean agency records; the Korean page
 * always shows everything.
 */
export function resolveEnglishOnly(lang: UILanguage, requested?: boolean | null): boolean {
  if (lang === 'ko') return false;
  return requested === undefined || requested === null ? true : Boolean(requested);
}

/** English-origin rows first; each group keeps the date order it arrived in. */
export function orderDirectBuyRows(rows: DirectBuyRow[], lang: UILanguage): DirectBuyRow[] {
  if (lang === 'ko') return rows;
  return [...rows.filter((row) => row.originalLang === 'en'), ...rows.filter((row) => row.originalLang !== 'en')];
}

/** Counts over the whole direct-buy set, so chips never move while filtering. */
export function directBuyFacets(rows: DirectBuyRow[]): DirectBuyFacets {
  const platforms = new Map<string, number>();
  const substances = new Map<string, number>();
  const categories = new Map<string, number>();
  for (const row of rows) {
    for (const id of row.platformIds) platforms.set(id, (platforms.get(id) || 0) + 1);
    for (const id of row.substanceIds) substances.set(id, (substances.get(id) || 0) + 1);
    categories.set(row.categoryId, (categories.get(row.categoryId) || 0) + 1);
  }
  const toItems = (map: Map<string, number>, limit: number): DirectBuyFacetItem[] =>
    Array.from(map.entries())
      .map(([key, count]) => ({ key, count }))
      .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key))
      .slice(0, limit);
  return {
    platforms: toItems(platforms, 16),
    substances: toItems(substances, 20),
    categories: toItems(categories, 10),
  };
}

export function directBuyHubMatches(
  rows: DirectBuyRow[],
  kind: 'platform' | 'substance' | 'category',
  key: string
): DirectBuyRow[] {
  if (kind === 'platform') return rows.filter((row) => row.platformIds.includes(key));
  if (kind === 'substance') return rows.filter((row) => row.substanceIds.includes(key));
  return rows.filter((row) => row.categoryId === key);
}

/** Is `key` a hub the site defines (regardless of how many rows it currently has)? */
export function isDirectBuyHubKey(kind: 'platform' | 'substance' | 'category', key: string): boolean {
  if (kind === 'platform') return DIRECT_BUY_HUB_PLATFORMS.includes(key);
  if (kind === 'substance') return DIRECT_BUY_HUB_SUBSTANCES.includes(key);
  if (kind === 'category') return (DIRECT_BUY_HUB_CATEGORIES as string[]).includes(key);
  return false;
}

export interface DirectBuyHubRef {
  kind: 'platform' | 'substance' | 'category';
  key: string;
  count: number;
}

/** The indexed hub set: fixed definitions that currently carry ≥ 3 rows. */
export function directBuyIndexedHubs(rows: DirectBuyRow[]): DirectBuyHubRef[] {
  const out: DirectBuyHubRef[] = [];
  for (const key of DIRECT_BUY_HUB_PLATFORMS) {
    const count = rows.filter((row) => row.platformIds.includes(key)).length;
    if (count >= DIRECT_BUY_HUB_MIN_RECORDS) out.push({ kind: 'platform', key, count });
  }
  for (const key of DIRECT_BUY_HUB_SUBSTANCES) {
    const count = rows.filter((row) => row.substanceIds.includes(key)).length;
    if (count >= DIRECT_BUY_HUB_MIN_RECORDS) out.push({ kind: 'substance', key, count });
  }
  for (const key of DIRECT_BUY_HUB_CATEGORIES) {
    const count = rows.filter((row) => row.categoryId === key).length;
    if (count >= DIRECT_BUY_HUB_MIN_RECORDS) out.push({ kind: 'category', key, count });
  }
  return out;
}

/**
 * Sitemap suffixes for the direct-buy family. The URL budget is deliberate: the
 * hub pair (ko/en) plus only the fixed hub definitions that carry ≥ 3 rows —
 * 20 URLs at most (10 suffixes × 2 languages), never one URL per inspection row.
 */
export function directBuySitemapEntries(
  rows: DirectBuyRow[]
): Array<{ suffix: string; lastmod: string; changefreq: string; priority: string }> {
  const today = new Date().toISOString().slice(0, 10);
  const latest = rows.reduce((max, row) => (row.publishedAt > max ? row.publishedAt : max), '');
  const entries: Array<{ suffix: string; lastmod: string; changefreq: string; priority: string }> = [
    { suffix: '/direct-buy', lastmod: latest || today, changefreq: 'daily', priority: '0.9' },
  ];
  const hubLastmod = (list: DirectBuyRow[]) =>
    list.reduce((max, row) => (row.publishedAt > max ? row.publishedAt : max), '') || latest || today;
  for (const hub of directBuyIndexedHubs(rows)) {
    const list = directBuyHubMatches(rows, hub.kind, hub.key);
    entries.push({
      suffix: `/direct-buy/${hub.kind}/${hub.key}`,
      lastmod: hubLastmod(list),
      changefreq: 'weekly',
      priority: '0.7',
    });
  }
  return entries;
}

/** Plain-language label of a hub key in the requested language. */
export function directBuyHubLabel(kind: 'platform' | 'substance' | 'category', key: string, lang: string): string {
  if (kind === 'platform') return directBuyPlatformLabel(key, lang);
  if (kind === 'substance') return directBuySubstanceLabel(key, lang);
  return directBuyCategoryLabel(key, lang);
}

export { directBuyPlatformIds };
