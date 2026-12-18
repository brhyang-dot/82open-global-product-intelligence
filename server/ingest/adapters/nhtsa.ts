/**
 * US NHTSA — vehicle, equipment, tire and child-seat safety recalls.
 *
 * `https://api.nhtsa.gov/recalls` answers without a key and without a date
 * filter: it pages the whole 30,000-record file newest-first, 100 per page
 * (`max=100`; the API ignores larger values and caps at 100). A run therefore
 * reads one to a few pages and stops the moment a record is older than the
 * window, instead of asking the API for a query it does not support.
 *
 * The feed covers every campaign type the agency publishes:
 *   V  vehicles            T  tires            E  motor vehicle equipment
 *   C  child car seats
 * The record is reproduced as published — manufacturer, subject, description,
 * consequence, corrective action, potential units affected — and the campaign
 * number is kept for the NHTSA recall page (`nhtsa.gov/recalls?nhtsaId=…`).
 */
import type { RecallRecord } from '../types';
import { cleanText, isoDate } from '../text';
import {
  composeTitleAndSummary,
  extractLegalBasis,
  extractModelFromText,
  finalizeRecord,
  modelFieldValue,
  recallIdFor,
  riskTypesFromText,
} from '../normalize';
import { fetchJson } from '../http';

const ENDPOINT = 'https://api.nhtsa.gov/recalls';

export interface NhtsaRawRecall {
  id?: number;
  campaignId?: string;
  recall573Date?: string;
  nhtsaCampaignNumber?: string;
  typeCode?: string;
  manufacturerName?: string;
  subject?: string;
  description?: string;
  consequence?: string;
  correctiveAction?: string;
  potaff?: number;
  recallType?: string;
  mfrRecallNumber?: string;
  createDate?: string;
  parkIt?: boolean;
  parkVehicleYn?: boolean;
  parkOutsideYn?: boolean;
  overTheAirUpdateYn?: boolean;
}

export interface NhtsaEnvelope {
  meta?: { pagination?: { count?: number; total?: number; offset?: number } };
  results?: NhtsaRawRecall[];
}

/** One page of the feed (the API caps `max` at 100). */
export function nhtsaUrl(offset = 0, max = 100): string {
  return `${ENDPOINT}?max=${Math.min(Math.max(max, 1), 100)}&offset=${offset}`;
}

const TYPE_META: Record<string, { category: string; units: string }> = {
  V: { category: 'Motor vehicles', units: 'vehicles' },
  T: { category: 'Tires', units: 'tires' },
  E: { category: 'Motor vehicle equipment', units: 'equipment' },
  C: { category: 'Child car seats', units: 'child car seats' },
};

/** "Wheelchair Lift May Have Incorrectly Labeled Controller/FMVSS 403" — the FMVSS tag is kept in legalBasis, not the name. */
function subjectHeadline(subject: string | undefined): string {
  return cleanText((subject || '').replace(/\s*\/\s*FMVSS[\s\S]*$/i, '')) || 'Unknown vehicle recall';
}

export function parseNhtsaRecords(
  raw: NhtsaRawRecall[],
  options: { feedUrl: string; fetchedAt: string; since?: string }
): RecallRecord[] {
  const out: RecallRecord[] = [];
  for (const item of raw) {
    if (!item || !item.campaignId) continue;
    const publishedAt = isoDate(item.recall573Date) || isoDate(item.createDate) || isoDate(options.fetchedAt);
    if (options.since && publishedAt < options.since) continue;

    const manufacturer = cleanText(item.manufacturerName || '') || undefined;
    const subject = subjectHeadline(item.subject);
    const description = cleanText(item.description || '');
    const consequence = cleanText(item.consequence || '');
    const corrective = cleanText(item.correctiveAction || '');
    const meta = TYPE_META[item.typeCode || 'V'] || TYPE_META.V;
    const model = modelFieldValue(extractModelFromText(description));
    const risks = riskTypesFromText(`${item.subject || ''} ${consequence} ${description}`);
    const titleText = manufacturer ? `${subject} — ${manufacturer}` : subject;
    const { title, summary } = composeTitleAndSummary({
      productName: subject,
      brand: manufacturer,
      danger: consequence || description,
      riskTypes: risks,
      sourceTitle: titleText,
    });
    const units = typeof item.potaff === 'number' && item.potaff > 0 ? `${item.potaff.toLocaleString('en-US')} ${meta.units}` : undefined;

    out.push(
      finalizeRecord({
        recallId: recallIdFor('us_nhtsa', item.campaignId),
        source: 'us_nhtsa',
        sourceRecordId: item.campaignId,
        sourceUrl: `https://www.nhtsa.gov/recalls?nhtsaId=${encodeURIComponent(item.campaignId)}`,
        sourceLanguage: 'en',
        publishedAt,
        jurisdiction: 'US',
        notifyingCountry: 'United States (NHTSA)',
        title,
        summary,
        product: {
          name: subject,
          brand: manufacturer,
          model: model || undefined,
          models: model ? [model] : undefined,
          modelFromText: Boolean(model),
          categorySource: meta.category,
          description,
          units,
          images: [],
        },
        hazard: {
          riskTypes: risks,
          danger: consequence || description.slice(0, 600),
        },
        measures: [
          {
            operator: manufacturer,
            measure: corrective || 'Recall notice published by NHTSA (remedy described in the notice)',
          },
        ],
        consumerAction: corrective || undefined,
        legalBasis: extractLegalBasis(`${item.subject || ''} ${description}`),
        status: 'open',
        match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
        provenance: {
          fetchedAt: options.fetchedAt,
          feedUrl: options.feedUrl,
          dataset: 'recalls',
          sourceDetailId: item.nhtsaCampaignNumber || item.campaignId,
        },
      })
    );
  }
  return out;
}

/**
 * Read the newest pages until the window is covered. `maxPages` bounds a run
 * (6 pages = 600 newest campaigns, about seven months at the measured pace) so
 * a date change upstream cannot turn a daily ingest into a crawl of the file.
 */
export async function fetchNhtsa(
  since: string,
  maxPages = 6
): Promise<{ ok: boolean; url: string; json: NhtsaRawRecall[]; pages: number; errors: string[] }> {
  const all: NhtsaRawRecall[] = [];
  const errors: string[] = [];
  let pages = 0;
  let ok = false;
  for (let page = 0; page < maxPages; page += 1) {
    const url = nhtsaUrl(page * 100, 100);
    const res = await fetchJson<NhtsaEnvelope>(url, { timeoutMs: 45_000 });
    if (!res.ok || !res.json) {
      errors.push(res.error || `HTTP ${res.status}`);
      break;
    }
    ok = true;
    pages += 1;
    const results = res.json.results || [];
    all.push(...results);
    const oldest = results.reduce((min, item) => {
      const date = isoDate(item.recall573Date) || isoDate(item.createDate);
      return date && (!min || date < min) ? date : min;
    }, '');
    if (!results.length || results.length < 100 || !oldest || oldest < since) break;
  }
  return { ok, url: nhtsaUrl(0, 100), json: all, pages, errors };
}
