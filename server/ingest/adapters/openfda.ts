/**
 * openFDA — medical-device recalls and food enforcement reports.
 *
 * No key is required: 240 requests per minute and 1,000 per day per IP. A run
 * therefore makes exactly two calls (one per dataset, 100 records each, newest
 * first) and filters the window locally instead of paging through decades.
 *
 * Endpoint note (2026-12-18): the old host `api.open.fda.gov` no longer
 * resolves (NXDOMAIN), which is why the 2026-12-11..17 runs stored 0 openFDA
 * records while both calls were failing. The live host is `api.fda.gov` — the
 * same API, same datasets, same sort parameters — and it answers recent
 * records again (device recalls posted 2026-12-11, food reports 2026-12-09).
 *
 * These records rarely match an industrial dossier; they are here because the
 * food and device recall text is what newsvow and sockopower quote, and because
 * the product code + K-number give a second identifier axis for a device.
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

const DEVICE_URL = 'https://api.fda.gov/device/recall.json';
const FOOD_URL = 'https://api.fda.gov/food/enforcement.json';

interface DeviceRecall {
  cfres_id?: string;
  product_res_number?: string;
  event_date_initiated?: string;
  event_date_posted?: string;
  recall_status?: string;
  product_code?: string;
  k_numbers?: string[];
  product_description?: string;
  code_info?: string;
  recalling_firm?: string;
  reason_for_recall?: string;
  action?: string;
  product_quantity?: string;
  distribution_pattern?: string;
  root_cause_description?: string;
}

interface FoodEnforcement {
  event_id?: string;
  recall_number?: string;
  report_number?: string;
  report_date?: string;
  recall_initiation_date?: string;
  classification?: string;
  product_description?: string;
  reason_for_recall?: string;
  distribution_pattern?: string;
  recalling_firm?: string;
  voluntary_mandated?: string;
  status?: string;
  product_quantity?: string;
  code_info?: string;
  state?: string;
  country?: string;
}

/** openFDA food/enforcement dates are compact `YYYYMMDD`; device dates are ISO. */
function anyDate(value: string | undefined): string {
  if (!value) return '';
  const compact = value.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (compact) return `${compact[1]}-${compact[2]}-${compact[3]}`;
  return isoDate(value);
}

interface FdaEnvelope<T> {
  meta?: { last_updated?: string; results?: { total?: number } };
  results?: T[];
}

function productNameFromDescription(description: string | undefined): string {
  const clean = cleanText(description || '');
  if (!clean) return 'Unknown product';
  const head = clean.split(/[;.]/)[0].trim();
  return (head.length > 4 ? head : clean).slice(0, 160);
}

export function deviceRecallUrl(): string {
  return `${DEVICE_URL}?limit=100&sort=event_date_posted:desc`;
}

export function foodEnforcementUrl(): string {
  return `${FOOD_URL}?limit=100&sort=report_date:desc`;
}

export function parseDeviceRecalls(
  raw: DeviceRecall[],
  options: { feedUrl: string; fetchedAt: string; since: string }
): RecallRecord[] {
  const out: RecallRecord[] = [];
  for (const item of raw) {
    const posted = isoDate(item.event_date_posted) || isoDate(item.event_date_initiated);
    if (!posted || posted < options.since) continue;
    const productDescription = cleanText(item.product_description || '');
    const productName = productNameFromDescription(productDescription);
    const reason = cleanText(item.reason_for_recall || '');
    const model = modelFieldValue(extractModelFromText(`${item.code_info || ''} ${productDescription}`));
    const { title, summary } = composeTitleAndSummary({
      productName,
      brand: cleanText(item.recalling_firm || '') || undefined,
      model: model || undefined,
      danger: reason,
      riskTypes: riskTypesFromText(reason),
    });
    const recordId = `device-${item.product_res_number || item.cfres_id || posted}`;

    out.push(
      finalizeRecord({
        recallId: recallIdFor('openfda', recordId),
        source: 'openfda',
        sourceRecordId: recordId,
        sourceUrl: `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfRes/res.cfm?id=${encodeURIComponent(
          item.cfres_id || ''
        )}`,
        sourceLanguage: 'en',
        publishedAt: posted,
        jurisdiction: 'US',
        notifyingCountry: 'United States (openFDA)',
        title,
        summary,
        product: {
          name: productName,
          brand: cleanText(item.recalling_firm || '') || undefined,
          model: model || undefined,
          models: model ? [model] : undefined,
          modelFromText: Boolean(model),
          categorySource: cleanText(item.product_code || '') || undefined,
          description: productDescription,
          units: cleanText(item.product_quantity || '') || undefined,
          images: [],
          soldAt: cleanText(item.distribution_pattern || '') || undefined,
        },
        hazard: {
          riskTypes: riskTypesFromText(reason),
          danger: reason || productDescription.slice(0, 400),
        },
        measures: [{ operator: cleanText(item.recalling_firm || '') || undefined, measure: cleanText(item.action || 'Recall') }],
        consumerAction: cleanText(item.action || '') || undefined,
        legalBasis: extractLegalBasis(reason),
        status: (item.recall_status || '').toLowerCase() === 'terminated' ? 'closed' : 'open',
        match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
        provenance: {
          fetchedAt: options.fetchedAt,
          feedUrl: options.feedUrl,
          dataset: 'device/recall',
          sourceDetailId: item.k_numbers?.join(', '),
        },
      })
    );
  }
  return out;
}

export function parseFoodEnforcement(
  raw: FoodEnforcement[],
  options: { feedUrl: string; fetchedAt: string; since: string }
): RecallRecord[] {
  const out: RecallRecord[] = [];
  for (const item of raw) {
    const posted = anyDate(item.report_date) || anyDate(item.recall_initiation_date);
    if (!posted || posted < options.since) continue;
    const productDescription = cleanText(item.product_description || '');
    const productName = productNameFromDescription(productDescription);
    const reason = cleanText(item.reason_for_recall || '');
    const brand = cleanText(item.recalling_firm || '') || undefined;
    const { title, summary } = composeTitleAndSummary({
      productName,
      brand,
      danger: reason,
      riskTypes: riskTypesFromText(reason),
    });
    const recallNumber = item.recall_number || item.report_number || item.event_id || posted;
    const recordId = `food-${recallNumber}`;

    out.push(
      finalizeRecord({
        recallId: recallIdFor('openfda', recordId),
        source: 'openfda',
        sourceRecordId: recordId,
        sourceUrl: `https://www.accessdata.fda.gov/scripts/enforcement/enforce_rpt-Product-Tabs.cfm?action=select&id=${encodeURIComponent(
          recallNumber
        )}`,
        sourceLanguage: 'en',
        publishedAt: posted,
        jurisdiction: 'US',
        notifyingCountry: `United States (${cleanText(item.state || 'openFDA')})`,
        title,
        summary,
        product: {
          name: productName,
          brand,
          categorySource: cleanText(item.classification || '') || undefined,
          description: productDescription,
          units: cleanText(item.product_quantity || '') || undefined,
          images: [],
          soldAt: cleanText(item.distribution_pattern || '') || undefined,
        },
        hazard: {
          riskTypes: riskTypesFromText(reason),
          danger: reason || productDescription.slice(0, 400),
          level: cleanText(item.classification || '') || undefined,
        },
        measures: [
          {
            operator: brand,
            measure: cleanText(item.voluntary_mandated || '') || 'Enforcement report (FDA)',
          },
        ],
        consumerAction: undefined,
        legalBasis: extractLegalBasis(reason),
        status: (item.status || '').toLowerCase().includes('completed') ? 'closed' : 'open',
        match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
        provenance: {
          fetchedAt: options.fetchedAt,
          feedUrl: options.feedUrl,
          dataset: 'food/enforcement',
          sourceDetailId: item.event_id,
        },
      })
    );
  }
  return out;
}

export async function fetchOpenFda(
  options: { since: string; includeFood?: boolean }
): Promise<{
  ok: boolean;
  urls: string[];
  device: DeviceRecall[];
  food: FoodEnforcement[];
  errors: string[];
}> {
  const errors: string[] = [];
  const deviceRes = await fetchJson<FdaEnvelope<DeviceRecall>>(deviceRecallUrl(), { timeoutMs: 60_000 });
  if (!deviceRes.ok) errors.push(`device/recall: ${deviceRes.error || deviceRes.status}`);
  const device = deviceRes.json?.results || [];

  let food: FoodEnforcement[] = [];
  if (options.includeFood !== false) {
    const foodRes = await fetchJson<FdaEnvelope<FoodEnforcement>>(foodEnforcementUrl(), { timeoutMs: 60_000 });
    if (!foodRes.ok) errors.push(`food/enforcement: ${foodRes.error || foodRes.status}`);
    food = foodRes.json?.results || [];
  }

  return {
    ok: deviceRes.ok || food.length > 0,
    urls: [deviceRecallUrl(), foodEnforcementUrl()],
    device,
    food,
    errors,
  };
}

export type { DeviceRecall, FoodEnforcement };
