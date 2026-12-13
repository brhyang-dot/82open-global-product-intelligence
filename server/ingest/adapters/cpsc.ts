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
