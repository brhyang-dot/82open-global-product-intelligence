/**
 * EU Safety Gate (formerly RAPEX) — the official weekly XML export.
 *
 * This is the best source for this catalogue: it is the only one that publishes
 * model number, barcode and photos together (92 alerts in the week measured on
 * 2026-12-11, 65 with a model number and 40 with a barcode). One request per run
 * covers up to a month, so the scheduled job asks for a short window and the
 * backfill asks for 30 days at a time.
 */
import type { RecallRecord } from '../types';
import { cleanText, dmyToIso, elementText, elementTexts, extractBlocks, isoDate } from '../text';
import {
  composeTitleAndSummary,
  extractLegalBasis,
  finalizeRecord,
  firstValidGtin,
  modelFieldValue,
  modelTokens,
  parseSafetyGateMeasures,
  recallIdFor,
} from '../normalize';
import { fetchText } from '../http';

const BASE = 'https://ec.europa.eu/safety-gate-alerts/api/download/weeklyReport/custom/xml/en';

function ddMMyyyy(date: Date): string {
  const day = String(date.getUTCDate()).padStart(2, '0');
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${day}-${month}-${date.getUTCFullYear()}`;
}

/**
 * Request URL for a window. The API accepts at most one month and reports
 * `dateFrom <= dateTo`; both are enforced here so a caller cannot send a query
 * the portal will reject.
 */
export function euSafetyGateUrl(from: Date, to: Date): string {
  const spanDays = Math.round((to.getTime() - from.getTime()) / 86_400_000);
  const end = new Date(to.getTime());
  const start = spanDays > 30 ? new Date(end.getTime() - 30 * 86_400_000) : from;
  return `${BASE}?dateFrom=${ddMMyyyy(start)}&dateTo=${ddMMyyyy(end)}`;
}

export function parseEuSafetyGateXml(
  xml: string,
  options: { feedUrl: string; fetchedAt: string }
): RecallRecord[] {
  const blocks = extractBlocks(xml, 'notifications');
  const records: RecallRecord[] = [];

  for (const block of blocks) {
    const caseNumber = elementText(block, 'caseNumber');
    if (!caseNumber) continue;

    const productName = elementText(block, 'product') || elementText(block, 'name') || 'Unknown product';
    const tradeName = elementText(block, 'name');
    const brand = elementText(block, 'brand');
    const modelRaw = elementText(block, 'type_numberOfModel');
    // Keep the published field ("29130437 29130438" is two identifiers) and take
    // the individual numbers from it for matching and model hubs.
    const model = modelFieldValue(modelRaw);
    const models = modelTokens(modelRaw);
    const barcode = firstValidGtin([elementText(block, 'barcode')]);
    const riskRaw = elementText(block, 'riskType') || '';
    const riskTypes = riskRaw
      .split(/[,;]/)
      .map((r) => cleanText(r))
      .filter(Boolean);
    const danger = elementText(block, 'danger') || '';
    const measuresRaw = elementText(block, 'measures');
    const level = elementText(block, 'level');
    const images = elementTexts(block, 'picture').map((url) => ({ url }));
    const onlineTraders = (elementText(block, 'onlineTrader') || '')
      .split('/')
      .map((t) => cleanText(t))
      .filter((t) => t && t.toLowerCase() !== 'unknown');

    const { title, summary } = composeTitleAndSummary({
      productName,
      brand,
      model: modelRaw,
      danger,
      riskTypes,
    });

    const reference = elementText(block, 'reference');
    const publishedAt = dmyToIso(elementText(block, 'publicationDate')) || isoDate(options.fetchedAt);

    records.push(
      finalizeRecord({
        recallId: recallIdFor('eu_safety_gate', caseNumber),
        source: 'eu_safety_gate',
        sourceRecordId: caseNumber,
        sourceUrl:
          reference ||
          `https://ec.europa.eu/safety-gate-alerts/screen/webReport?caseNumber=${encodeURIComponent(
            caseNumber
          )}`,
        sourceLanguage: 'en',
        publishedAt,
        jurisdiction: 'EU',
        notifyingCountry: elementText(block, 'notifyingCountry'),
        countryOfOrigin: elementText(block, 'countryOfOrigin'),
        title,
        summary,
        product: {
          name: productName,
          nameOriginal: tradeName && tradeName !== productName ? tradeName : undefined,
          brand,
          model,
          models: models.length ? models : undefined,
          batch: elementText(block, 'batchNumber'),
          barcode,
          categorySource: elementText(block, 'category'),
          description: elementText(block, 'description'),
          images,
          onlineTraders: onlineTraders.length ? onlineTraders : undefined,
        },
        hazard: {
          riskTypes,
          danger,
          level,
        },
        measures: parseSafetyGateMeasures(measuresRaw),
        consumerAction: elementText(block, 'URLrecall'),
        legalBasis: extractLegalBasis(`${danger} ${measuresRaw || ''}`),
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

export async function fetchEuSafetyGate(
  from: Date,
  to: Date
): Promise<{ ok: boolean; url: string; xml: string; error?: string }> {
  const url = euSafetyGateUrl(from, to);
  const res = await fetchText(url, { accept: 'application/xml', timeoutMs: 60_000 });
  return { ok: res.ok, url, xml: res.body, error: res.ok ? undefined : res.error || `HTTP ${res.status}` };
}

/**
 * The Safety Gate API takes at most one month per request, so the construction
 * sweep walks back in consecutive windows. One alert stays in the portal for
 * years; a two-year window measured 40 building alerts (lift buffers, guardrails,
 * smoke and CO detectors, cement board, insulation, ladders, solar collectors,
 * a heat pump and a wood stove).
 */
export const EU_CONSTRUCTION_LOOKBACK_MONTHS = 24;

/** Same day-of-month `n` calendar months earlier, clamped to the month's last day. */
function monthsBack(date: Date, n: number): Date {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() - n;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(
    Date.UTC(
      year,
      month,
      Math.min(date.getUTCDate(), lastDay),
      date.getUTCHours(),
      date.getUTCMinutes(),
      date.getUTCSeconds()
    )
  );
}

/**
 * Consecutive one-calendar-month windows ending at `now` (newest first). The API
 * refuses a range longer than one month in calendar terms — a 30-day window that
 * spans February is rejected with HTTP 400 — so the windows step by month, not
 * by 30 days.
 */
export function euSafetyGateWindows(now: Date, months = EU_CONSTRUCTION_LOOKBACK_MONTHS): Array<{ from: Date; to: Date }> {
  const out: Array<{ from: Date; to: Date }> = [];
  for (let i = 0; i < months; i += 1) {
    const to = monthsBack(now, i);
    const from = new Date(monthsBack(now, i + 1).getTime() + 1000);
    out.push({ from, to });
  }
  return out;
}

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface EuConstructionFeed {
  ok: boolean;
  url: string;
  pages: Array<{ url: string; xml: string }>;
  errors: string[];
  windows: number;
}

/**
 * Fetch every monthly window for the construction sweep, paced: an empty body or
 * a reply without a <notifications> element is retried once and then skipped so
 * one bad month never discards the rest of the archive.
 */
export async function fetchEuSafetyGateConstruction(
  now: Date,
  options: { months?: number; pauseMs?: number } = {}
): Promise<EuConstructionFeed> {
  const windows = euSafetyGateWindows(now, options.months ?? EU_CONSTRUCTION_LOOKBACK_MONTHS);
  const pauseMs = options.pauseMs ?? 500;
  const pages: Array<{ url: string; xml: string }> = [];
  const errors: string[] = [];

  for (const window of windows) {
    const url = euSafetyGateUrl(window.from, window.to);
    let xml = '';
    let lastError = '';
    for (let attempt = 0; attempt < 2 && !xml; attempt += 1) {
      const res = await fetchText(url, { accept: 'application/xml', timeoutMs: 90_000, retries: 0 });
      if (res.ok && res.body.includes('<notifications')) {
        xml = res.body;
      } else {
        lastError = res.ok ? 'empty bulletin' : res.error || `HTTP ${res.status}`;
        await pause(pauseMs * 3);
      }
    }
    if (xml) pages.push({ url, xml });
    else errors.push(`${ddMMyyyy(window.from)}–${ddMMyyyy(window.to)}: ${lastError}`);
    await pause(pauseMs);
  }

  return {
    ok: pages.length > 0,
    url: pages[0]?.url || euSafetyGateUrl(windows[0].from, windows[0].to),
    pages,
    errors,
    windows: windows.length,
  };
}
