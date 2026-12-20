/**
 * UK — Office for Product Safety and Standards (OPSS) "Product Safety Alerts,
 * Reports and Recalls", published on GOV.UK.
 *
 * Two keyless GOV.UK APIs, both plain JSON:
 *   1. search — `api/search.json?filter_content_store_document_type=
 *      product_safety_alert_report_recall&order=-public_timestamp` lists every
 *      notice newest-first (about 3,900 records, 100 a page);
 *   2. content — `api/content{link}` gives the notice itself: structured
 *      metadata (alert type, product category, risk level, notice date,
 *      measures) plus the HTML body (Summary / Product information table /
 *      Hazard / Corrective action).
 *
 * A run reads the search pages that fall inside its window and then one detail
 * call per notice in that window, four at a time, like a reader opening tabs.
 */
import type { RecallRecord } from '../types';
import { cleanText, extractCells, extractTableRows, isoDate, stripHtml } from '../text';
import {
  composeTitleAndSummary,
  extractLegalBasis,
  finalizeRecord,
  firstValidGtin,
  recallIdFor,
  riskTypesFromText,
} from '../normalize';
import { fetchJson } from '../http';

const SEARCH_URL = 'https://www.gov.uk/api/search.json';
const CONTENT_URL = 'https://www.gov.uk/api/content';
const DOCUMENT_TYPE = 'product_safety_alert_report_recall';

export interface UkOpssSearchItem {
  title?: string;
  link?: string;
  public_timestamp?: string;
  description?: string;
}

export interface UkOpssDetail {
  base_path?: string;
  title?: string;
  description?: string;
  first_published_at?: string;
  document_type?: string;
  details?: {
    body?: string;
    metadata?: {
      product_alert_type?: string;
      product_category?: string;
      product_measure_type?: string[];
      product_recall_alert_date?: string;
      product_risk_level?: string;
    };
    attachments?: Array<{ url?: string; title?: string; content_type?: string }>;
  };
}

export function ukOpssSearchUrl(start = 0, count = 100): string {
  const params = new URLSearchParams({
    filter_content_store_document_type: DOCUMENT_TYPE,
    count: String(Math.min(Math.max(count, 1), 100)),
    order: '-public_timestamp',
    start: String(start),
  });
  return `${SEARCH_URL}?${params.toString()}`;
}

export function ukOpssContentUrl(link: string): string {
  return `${CONTENT_URL}${link.startsWith('/') ? link : `/${link}`}`;
}

/** One `<h2 id="…">` section of the notice body (up to the next h2). */
function section(html: string, id: string): string {
  const start = html.search(new RegExp(`<h2[^>]*id="${id}"[^>]*>`, 'i'));
  if (start < 0) return '';
  const opened = html.slice(start);
  const closeIdx = opened.indexOf('</h2>');
  if (closeIdx < 0) return '';
  const rest = opened.slice(closeIdx + 5); // drop the heading itself
  const next = rest.search(/<h[23][\s>]/i);
  return next >= 0 ? rest.slice(0, next) : rest;
}

const UK_CATEGORY_LABEL: Record<string, string> = {
  toys: 'Toys',
  'electrical-appliances-equipment': 'Electrical appliances and equipment',
  'hobby-sports-equipment': 'Hobby/sports equipment',
  'household-decorative-articles': 'Decorative articles',
  'childcare-articles-childrens-equipment': "Childcare articles and children's equipment",
  'kitchen-cooking-accessories': 'Kitchen/cooking accessories',
  'clothing-textiles-fashion': 'Clothing, textiles and fashion items',
  'chemical-products': 'Chemical products',
  'lighting-equipment': 'Lighting equipment',
  'motor-vehicles': 'Motor vehicles',
  'protective-equipment': 'Protective equipment',
  'cosmetics': 'Cosmetics',
  'machinery': 'Machinery',
  'jewellery': 'Jewellery',
  'laser-pointers': 'Laser pointers',
  'stationery': 'Stationery',
  'construction-products': 'Construction products',
};

export function ukCategoryLabel(slug: string | undefined): string | undefined {
  const raw = cleanText(slug || '');
  if (!raw) return undefined;
  if (UK_CATEGORY_LABEL[raw]) return UK_CATEGORY_LABEL[raw];
  const words = raw.replace(/[-_]+/g, ' ').trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : undefined;
}

function capitalize(value: string | undefined): string | undefined {
  const raw = cleanText(value || '');
  if (!raw) return undefined;
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

export interface UkOpssParsed {
  sourceRecordId: string;
  productName: string;
  brand?: string;
  barcode?: string;
  categorySource?: string;
  description?: string;
  hazardText: string;
  correctiveText: string;
  countryOfOrigin?: string;
  legalBasis: string[];
  table: Map<string, string>;
}

/** Pull the published facts out of the notice HTML. */
export function parseUkOpssBody(body: string): UkOpssParsed {
  const summaryText = stripHtml(section(body, 'summary'));
  const infoHtml = section(body, 'product-information');
  const hazardText = stripHtml(section(body, 'hazard'));
  // The corrective-action block carries an h3 "Additional information" (PSD
  // number, notifying authority); that is provenance, not consumer advice.
  const correctiveText = stripHtml(section(body, 'corrective-action'))
    .replace(/\s*Additional information[\s\S]*$/i, '')
    .trim();
  const fullText = stripHtml(body);

  const table = new Map<string, string>();
  for (const row of extractTableRows(infoHtml)) {
    const cells = extractCells(row);
    if (cells.length < 2) continue;
    const key = stripHtml(cells[0]);
    const value = stripHtml(cells[1]);
    if (key && value && !table.has(key)) table.set(key, value);
  }
  const pick = (...keys: string[]) => {
    for (const key of keys) {
      for (const [label, value] of table) {
        if (label.toLowerCase() === key.toLowerCase() && value && value !== '-') return value;
      }
    }
    return undefined;
  };

  const summaryProduct = summaryText.match(/Product:\s*([\s\S]*?)(?=\s*(?:Hazard:|Corrective action:|$))/i)?.[1];
  const summaryHazard = summaryText.match(/Hazard:\s*([\s\S]*?)(?=\s*(?:Corrective action:|$))/i)?.[1];
  const summaryCorrective = summaryText.match(/Corrective action:\s*([\s\S]*?)$/i)?.[1];

  const barcodeDigits = firstValidGtin(
    (pick('Barcode', 'Barcodes', 'EAN', 'UPC', 'GTIN') || '')
      .split(/[,;/\s]+/)
      .filter(Boolean)
  );
  const notification = fullText.match(/PSD notification number:\s*([A-Za-z0-9-]+)/i)?.[1];

  return {
    sourceRecordId: notification || '',
    productName: cleanText(summaryProduct || ''),
    brand: pick('Manufacturer', 'Brand', 'Importer', 'Supplier', 'Distributor'),
    barcode: barcodeDigits,
    categorySource: cleanText(pick('Type') || '') || undefined,
    description: pick('Product Description', 'Description'),
    hazardText: hazardText || cleanText(summaryHazard || ''),
    correctiveText: correctiveText || cleanText(summaryCorrective || ''),
    countryOfOrigin: pick('Country of Origin', 'Country of origin'),
    legalBasis: extractLegalBasis(`${hazardText} ${correctiveText} ${fullText.slice(0, 4000)}`),
    table,
  };
}

export function parseUkOpssRecord(
  detail: UkOpssDetail,
  options: { feedUrl: string; fetchedAt: string }
): RecallRecord | null {
  const basePath = cleanText(detail.base_path || '');
  if (!basePath) return null;
  const titleRaw = cleanText(detail.title || '');
  if (!titleRaw) return null;
  const body = detail.details?.body || '';
  const meta = detail.details?.metadata || {};
  const parsed = parseUkOpssBody(body);
  const slug = basePath.split('/').filter(Boolean).pop() || basePath;
  const sourceRecordId = parsed.sourceRecordId || slug;
  const publishedAt =
    isoDate(meta.product_recall_alert_date || '') ||
    isoDate(detail.first_published_at || '') ||
    isoDate(options.fetchedAt);
  const titleClean = titleRaw.replace(/^Product (?:Recall|Safety Report|Safety Alert):\s*/i, '');
  const productName =
    parsed.productName ||
    cleanText(titleClean.replace(/\s*\([0-9A-Za-z/-]+\)\s*$/, '')) ||
    titleClean;
  const categorySource = ukCategoryLabel(meta.product_category) || parsed.categorySource;
  const risks = riskTypesFromText(`${titleRaw} ${parsed.hazardText} ${parsed.description || ''}`);
  const { title, summary } = composeTitleAndSummary({
    productName,
    brand: parsed.brand,
    danger: parsed.hazardText,
    riskTypes: risks,
    sourceTitle: titleRaw,
  });

  return finalizeRecord({
    recallId: recallIdFor('uk_opss', sourceRecordId),
    source: 'uk_opss',
    sourceRecordId,
    sourceUrl: `https://www.gov.uk${basePath}`,
    sourceLanguage: 'en',
    publishedAt,
    jurisdiction: 'UK',
    notifyingCountry: 'United Kingdom (OPSS)',
    countryOfOrigin: parsed.countryOfOrigin,
    title,
    summary,
    product: {
      name: productName,
      brand: parsed.brand,
      barcode: parsed.barcode,
      categorySource,
      description: parsed.description,
      images: [],
    },
    hazard: {
      riskTypes: risks,
      danger: parsed.hazardText || parsed.description || '',
      level: capitalize(meta.product_risk_level === 'not-provided' ? undefined : meta.product_risk_level),
    },
    measures: [
      {
        operator: parsed.brand,
        measure:
          parsed.correctiveText ||
          (meta.product_measure_type?.length
            ? `OPSS measure: ${meta.product_measure_type.join(', ')}`
            : 'Product safety notice published by OPSS'),
      },
    ],
    consumerAction: parsed.correctiveText || undefined,
    legalBasis: parsed.legalBasis,
    status: 'open',
    match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
    provenance: {
      fetchedAt: options.fetchedAt,
      feedUrl: options.feedUrl,
      dataset: meta.product_alert_type || 'product_safety_alert_report_recall',
      sourceDetailId: sourceRecordId,
    },
  });
}

/** Run `worker` over `items` with at most `limit` in flight, keeping order. */
async function mapPool<T, R>(items: T[], limit: number, worker: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(Math.max(limit, 1), items.length || 1) }, async () => {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      out[index] = await worker(items[index], index);
    }
  });
  await Promise.all(runners);
  return out;
}

/**
 * Recent notices inside the window, each with its detail document.
 * `maxPages` × 100 search rows bounds the list walk; `maxDetails` bounds the
 * per-notice calls (a fortnight measured 46 notices).
 */
export async function fetchUkOpss(
  since: string,
  options: { maxPages?: number; maxDetails?: number } = {}
): Promise<{
  ok: boolean;
  url: string;
  items: UkOpssSearchItem[];
  details: Array<{ item: UkOpssSearchItem; detail: UkOpssDetail | null }>;
  errors: string[];
}> {
  const maxPages = Math.max(1, Math.min(options.maxPages ?? 3, 5));
  const maxDetails = Math.max(1, Math.min(options.maxDetails ?? 120, 150));
  const items: UkOpssSearchItem[] = [];
  const errors: string[] = [];
  let ok = false;

  for (let page = 0; page < maxPages; page += 1) {
    const url = ukOpssSearchUrl(page * 100, 100);
    const res = await fetchJson<{ results?: UkOpssSearchItem[] }>(url, { timeoutMs: 45_000 });
    if (!res.ok || !res.json) {
      errors.push(`search p${page + 1}: ${res.error || `HTTP ${res.status}`}`);
      break;
    }
    ok = true;
    const results = res.json.results || [];
    items.push(...results);
    const oldest = results.reduce((min, item) => {
      const date = isoDate(item.public_timestamp);
      return date && (!min || date < min) ? date : min;
    }, '');
    if (!results.length || results.length < 100 || !oldest || oldest < since) break;
  }

  const inWindow = items
    .filter((item) => item.link && isoDate(item.public_timestamp) >= since)
    .slice(0, maxDetails);

  const details = await mapPool(inWindow, 4, async (item) => {
    const res = await fetchJson<UkOpssDetail>(ukOpssContentUrl(item.link as string), { timeoutMs: 30_000 });
    if (!res.ok || !res.json) {
      errors.push(`detail ${item.link}: ${res.error || `HTTP ${res.status}`}`);
      return { item, detail: null };
    }
    return { item, detail: res.json };
  });

  return { ok, url: ukOpssSearchUrl(0, 100), items: inWindow, details, errors };
}

/**
 * OPSS files building products under its own "construction-products" category
 * (fire doors and doorsets, fire alarm and voice alarm systems, smoke detectors,
 * EPDM façade membrane, cavity barriers, plywood, rooflights, cylinder locks,
 * insulation). The GOV.UK search API filters on that category directly, so the
 * whole category — about 15 notices — is fetched and classified.
 */
export const UK_CONSTRUCTION_CATEGORY = 'construction-products';

export function ukOpssCategorySearchUrl(category: string, start = 0, count = 100): string {
  const params = new URLSearchParams({
    filter_content_store_document_type: DOCUMENT_TYPE,
    filter_product_category: category,
    count: String(Math.min(Math.max(count, 1), 100)),
    order: '-public_timestamp',
    start: String(start),
  });
  return `${SEARCH_URL}?${params.toString()}`;
}

export async function fetchUkOpssConstruction(
  options: { category?: string; maxDetails?: number } = {}
): Promise<{
  ok: boolean;
  url: string;
  items: UkOpssSearchItem[];
  details: Array<{ item: UkOpssSearchItem; detail: UkOpssDetail | null }>;
  errors: string[];
}> {
  const category = options.category || UK_CONSTRUCTION_CATEGORY;
  const maxDetails = Math.max(1, Math.min(options.maxDetails ?? 60, 100));
  const items: UkOpssSearchItem[] = [];
  const errors: string[] = [];
  let ok = false;

  for (let page = 0; page < 2; page += 1) {
    const url = ukOpssCategorySearchUrl(category, page * 100, 100);
    const res = await fetchJson<{ results?: UkOpssSearchItem[] }>(url, { timeoutMs: 45_000 });
    if (!res.ok || !res.json) {
      errors.push(`category p${page + 1}: ${res.error || `HTTP ${res.status}`}`);
      break;
    }
    ok = true;
    const results = res.json.results || [];
    items.push(...results);
    if (results.length < 100) break;
  }

  const wanted = items.filter((item) => item.link).slice(0, maxDetails);
  const details = await mapPool(wanted, 4, async (item) => {
    const res = await fetchJson<UkOpssDetail>(ukOpssContentUrl(item.link as string), { timeoutMs: 30_000 });
    if (!res.ok || !res.json) {
      errors.push(`detail ${item.link}: ${res.error || `HTTP ${res.status}`}`);
      return { item, detail: null };
    }
    return { item, detail: res.json };
  });

  return { ok, url: ukOpssCategorySearchUrl(category, 0, 100), items: wanted, details, errors };
}
