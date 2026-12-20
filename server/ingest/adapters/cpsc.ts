/**
 * US CPSC — Consumer Product Safety Commission recall feed.
 *
 * `RestWebServices/Recall?format=json` answers without a key and accepts a date
 * filter, which is the only way to use it politely: the unfiltered dump is 27.9 MB
 * of 10,111 records, while one day of recalls is a few kilobytes.
 *
 * Known gaps, handled here rather than hidden:
 *  - `Products[].Model` is empty on all 10,111 records, so the model number has
 *    to come out of the prose (`modelFromText: true`) — 23.4% of records.
 *  - `ProductUPCs` exists on 4.5% of records and Mod-10 rejects some of those.
 */
import type { RecallRecord } from '../types';
import { cleanText, isoDate, stripHtml } from '../text';
import {
  composeTitleAndSummary,
  extractLegalBasis,
  extractModelFromText,
  finalizeRecord,
  firstValidGtin,
  modelFieldValue,
  recallIdFor,
  riskTypesFromText,
} from '../normalize';
import { fetchJson } from '../http';

const ENDPOINT = 'https://www.saferproducts.gov/RestWebServices/Recall?format=json';

export interface CpscRawRecord {
  RecallID?: number;
  RecallNumber?: string;
  RecallDate?: string;
  Description?: string;
  URL?: string;
  Title?: string;
  ConsumerContact?: string;
  LastPublishDate?: string;
  Products?: Array<{ Name?: string; Description?: string; Model?: string; Type?: string; CategoryID?: string; NumberOfUnits?: string }>;
  Images?: Array<{ URL?: string; Caption?: string }>;
  Injuries?: Array<{ Name?: string }>;
  Hazards?: Array<{ Name?: string }>;
  Manufacturers?: Array<{ Name?: string }>;
  Importers?: Array<{ Name?: string }>;
  Retailers?: Array<{ Name?: string }>;
  Distributors?: Array<{ Name?: string }>;
  ManufacturerCountries?: Array<{ Country?: string }>;
  ProductUPCs?: Array<{ UPC?: string }>;
  SoldAtLabel?: string | null;
}

function ymd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function cpscUrl(from: Date, to: Date): string {
  const params = new URLSearchParams({
    format: 'json',
    RecallDateStart: ymd(from),
    RecallDateEnd: ymd(to),
  });
  return `https://www.saferproducts.gov/RestWebServices/Recall?${params.toString()}`;
}

/**
 * Product-name searches for the Building & Construction sweep.
 *
 * A daily window only carries the last two weeks, so building systems recalled
 * in earlier years (gas boilers, smoke and CO alarms, fire alarm panels,
 * electrical panels and circuit breakers, ceiling fans, heat pumps, ladders,
 * sprinklers) would never enter the catalogue. CPSC filters on `ProductName`
 * server-side, so each term is one small request instead of the 27.9 MB dump.
 * Every hit is still classified by `recallGroupOf` — a lawn sprinkler or a pool
 * ladder that shares a word is dropped by the classifier.
 */
export const CPSC_CONSTRUCTION_TERMS: string[] = [
  'boiler',
  'furnace',
  'water heater',
  'heat pump',
  'range hood',
  'ventilation fan',
  'ceiling fan',
  'smoke alarm',
  'smoke detector',
  'fire alarm',
  'smoke',
  'carbon monoxide alarm',
  'carbon monoxide detector',
  'sprinkler',
  'electrical panel',
  'load center',
  'circuit breaker',
  'gfci',
  'electrical outlet',
  'drywall',
  'ladder',
  'window opening',
  'window hinge',
  'patio door',
  'sliding door',
  'handrail',
  'guardrail',
  'skylight',
  'sump pump',
  'baseboard heater',
  'attic fan',
];

/** The construction sweep looks back to this date (the register goes back to 1977). */
export const CPSC_CONSTRUCTION_SINCE = '2000-01-01';

export function cpscConstructionUrl(term: string, from: Date, to: Date): string {
  const params = new URLSearchParams({
    format: 'json',
    RecallDateStart: ymd(from),
    RecallDateEnd: ymd(to),
    ProductName: term,
  });
  return `https://www.saferproducts.gov/RestWebServices/Recall?${params.toString()}`;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** CPSC answers a throttled query with a one-element error record, not an HTTP error. */
function isErrorRecord(rows: unknown): boolean {
  return Array.isArray(rows) && rows.length > 0 && (rows[0] as { RecallID?: number })?.RecallID === 0;
}

export interface CpscConstructionFeed {
  ok: boolean;
  url: string;
  json: CpscRawRecord[];
  errors: string[];
  queries: number;
  answers: number;
}

/**
 * Every construction query, one after another with a pause: CPSC's provider
 * fails under parallel bursts, so a throttled term is retried once and then
 * reported instead of aborting the sweep.
 */
export async function fetchCpscConstruction(
  from: Date,
  to: Date,
  options: { terms?: string[]; pauseMs?: number } = {}
): Promise<CpscConstructionFeed> {
  const terms = options.terms || CPSC_CONSTRUCTION_TERMS;
  const pauseMs = options.pauseMs ?? 700;
  const errors: string[] = [];
  const byNumber = new Map<string, CpscRawRecord>();
  let answers = 0;

  for (const term of terms) {
    const url = cpscConstructionUrl(term, from, to);
    let json: CpscRawRecord[] | null = null;
    let lastError = '';
    for (let attempt = 0; attempt < 2 && !json; attempt += 1) {
      const res = await fetchJson<CpscRawRecord[]>(url, { timeoutMs: 60_000 });
      if (!res.ok || !Array.isArray(res.json)) {
        lastError = res.error || 'unexpected response';
      } else if (isErrorRecord(res.json)) {
        lastError = 'source returned an error record';
      } else {
        json = res.json;
      }
      if (!json) await pause(pauseMs * 2);
    }
    if (!json) {
      errors.push(`${term}: ${lastError}`);
      await pause(pauseMs);
      continue;
    }
    answers += 1;
    for (const item of json) {
      if (item && item.RecallNumber) byNumber.set(item.RecallNumber, item);
    }
    await pause(pauseMs);
  }

  return {
    ok: answers > 0,
    url: cpscConstructionUrl(terms[0] || 'boiler', from, to),
    json: Array.from(byNumber.values()),
    errors,
    queries: terms.length,
    answers,
  };
}

const COMPANY_SUFFIX = /\b(inc\.?|llc|ltd\.?|co\.?|corp\.?|corporation|company|gmbh|s\.a\.|ag|plc|pty)\b/gi;

/** "Fantasia Trading LLC, of Ontario, Canada" -> "Fantasia Trading". */
function shortCompanyName(value: string | undefined): string | undefined {
  if (!value) return undefined;
  const withoutLocation = value.split(',')[0].trim();
  const cleaned = withoutLocation.replace(COMPANY_SUFFIX, '').replace(/\s+/g, ' ').trim();
  return cleaned || withoutLocation;
}

export function parseCpscRecords(
  raw: CpscRawRecord[],
  options: { feedUrl: string; fetchedAt: string }
): RecallRecord[] {
  const records: RecallRecord[] = [];

  for (const item of raw) {
    if (!item || !item.RecallNumber) continue;
    const products = item.Products || [];
    const firstProduct = products[0] || {};
    const description = cleanText(stripHtml(item.Description || ''));
    const productName =
      cleanText(firstProduct.Name || '') ||
      cleanText((item.Title || '').split(/recalls|Recall/)[0] || '') ||
      'Unknown product';
    const manufacturer = shortCompanyName(item.Manufacturers?.[0]?.Name);
    const importer = shortCompanyName(item.Importers?.[0]?.Name);
    const brand = manufacturer || importer;

    const modelField = firstProduct.Model ? modelFieldValue(firstProduct.Model) : undefined;
    const modelFromText = !modelField;
    const modelToken = modelField || extractModelFromText(description);
    const model = modelField || modelFieldValue(modelToken);
    const barcode = firstValidGtin((item.ProductUPCs || []).map((u) => u.UPC));

    const hazardNames = (item.Hazards || []).map((h) => cleanText(h.Name || '')).filter(Boolean);
    const danger = hazardNames.join(' ');
    const risks = riskTypesFromText(`${danger} ${description}`);
    const injuries = (item.Injuries || []).map((i) => cleanText(i.Name || '')).filter(Boolean).join(' ');

    const risksForTitle = risks.length ? risks : riskTypesFromText(item.Title || '');
    const { title, summary } = composeTitleAndSummary({
      productName,
      brand,
      model: model || undefined,
      danger,
      sourceTitle: cleanText(item.Title || ''),
      riskTypes: risksForTitle,
    });

    const retailers = (item.Retailers || []).map((r) => cleanText(r.Name || '')).filter(Boolean);
    const soldAtLabel = cleanText(item.SoldAtLabel || '') || undefined;

    records.push(
      finalizeRecord({
        recallId: recallIdFor('us_cpsc', item.RecallNumber),
        source: 'us_cpsc',
        sourceRecordId: item.RecallNumber,
        sourceUrl: item.URL || `https://www.cpsc.gov/Recalls`,
        sourceLanguage: 'en',
        publishedAt: isoDate(item.RecallDate) || isoDate(options.fetchedAt),
        jurisdiction: 'US',
        notifyingCountry: 'United States',
        countryOfOrigin: (item.ManufacturerCountries || []).map((c) => cleanText(c.Country || '')).filter(Boolean).join(', ') || undefined,
        title,
        summary,
        product: {
          name: productName,
          brand,
          model: model || undefined,
          models: model ? [model] : undefined,
          modelFromText: modelFromText && Boolean(model),
          batch: undefined,
          barcode,
          categorySource: cleanText(firstProduct.Type || '') || undefined,
          description,
          units: cleanText(firstProduct.NumberOfUnits || '') || undefined,
          images: (item.Images || [])
            .filter((img) => img?.URL)
            .map((img) => ({ url: img.URL as string, caption: cleanText(img.Caption || '') || undefined })),
          soldAt: [soldAtLabel, ...retailers].filter(Boolean).join(' ').slice(0, 600) || undefined,
        },
        hazard: {
          riskTypes: risks,
          danger: danger || description.slice(0, 600),
          injuries: injuries || undefined,
        },
        measures: [
          {
            operator: manufacturer || importer,
            measure: 'Recall notice published by the US CPSC (remedy described in the notice)',
          },
        ],
        consumerAction: cleanText(item.ConsumerContact || '') || undefined,
        legalBasis: extractLegalBasis(`${danger} ${description}`),
        status: 'open',
        match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
        provenance: {
          fetchedAt: options.fetchedAt,
          feedUrl: options.feedUrl,
        },
      })
    );
  }

  return records;
}

export async function fetchCpsc(
  from: Date,
  to: Date
): Promise<{ ok: boolean; url: string; json: CpscRawRecord[] | null; error?: string }> {
  const url = cpscUrl(from, to);
  const res = await fetchJson<CpscRawRecord[]>(url, { timeoutMs: 90_000 });
  return { ok: res.ok, url, json: res.json, error: res.error };
}
