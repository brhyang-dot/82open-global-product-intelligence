/**
 * Canada — Health Canada "Recalls and Safety Alerts" open dataset.
 *
 * The portal also offers RSS per topic, but each feed carries only the three
 * newest items; the open-data JSON linked from open.canada.ca is the full
 * register (about 34,500 records, updated daily) and answers without a key:
 *
 *   https://recalls-rappels.canada.ca/sites/default/files/opendata-donneesouvertes/HCRSAMOpenData.json
 *
 * One record per alert: NID, Title, URL, Organization (Transport Canada, CFIA,
 * Consumer product safety, Medical devices, …), Product, Issue, Category,
 * Recall class, "What you should do", Last updated, Archived.
 *
 * The file has no original publication date — only "Last updated" — so that is
 * the date stored and the run filters on it too. Archived records (Archived=1)
 * are skipped.
 */
import type { RecallRecord } from '../types';
import { cleanText, isoDate, stripHtml } from '../text';
import {
  composeTitleAndSummary,
  finalizeRecord,
  recallIdFor,
  riskTypesFromText,
} from '../normalize';
import { fetchText } from '../http';

export const CANADA_RECALLS_URL =
  'https://recalls-rappels.canada.ca/sites/default/files/opendata-donneesouvertes/HCRSAMOpenData.json';

export interface CanadaRawRecall {
  NID?: string;
  Title?: string;
  URL?: string;
  Organization?: string;
  Product?: string;
  Issue?: string;
  'What you should do'?: string;
  Category?: string;
  'Recall class'?: string;
  'Last updated'?: string | null;
  Archived?: string;
}

const ORG_LABEL: Record<string, string> = {
  TC: 'Transport Canada',
  CFIA: 'Canadian Food Inspection Agency',
  HC: 'Health Canada',
  'Medical devices': 'Medical devices',
  'Consumer product safety': 'Consumer product safety',
  'Drugs and health products': 'Drugs and health products',
  'Marketed health products': 'Marketed health products',
  'Controlled substances and cannabis': 'Controlled substances and cannabis',
  'Communications and Public Affairs Branch': 'Health Canada',
};

export function canadaOrgLabel(org: string | undefined): string {
  const raw = cleanText(org || '');
  return ORG_LABEL[raw] || raw || 'Health Canada';
}

export function parseCanadaRecalls(
  raw: CanadaRawRecall[],
  options: { feedUrl: string; fetchedAt: string; since?: string }
): RecallRecord[] {
  const out: RecallRecord[] = [];
  for (const item of raw) {
    if (!item || !item.NID) continue;
    if (String(item.Archived || '0') === '1') continue;
    const updated = isoDate(item['Last updated'] || '');
    if (options.since && (!updated || updated < options.since)) continue;

    const orgLabel = canadaOrgLabel(item.Organization);
    const category = cleanText(item.Category || '');
    const issue = cleanText(item.Issue || '');
    const title = cleanText(stripHtml(item.Title || '')) || 'Unknown product';
    const productName = cleanText(stripHtml(item.Product || '')) || title;
    const consumerAction = cleanText(stripHtml(item['What you should do'] || '')) || undefined;
    const recallClass = cleanText(item['Recall class'] || '');
    const risks = riskTypesFromText(`${issue} ${title}`);
    const { title: composedTitle } = composeTitleAndSummary({
      productName,
      danger: issue ? `${issue}.` : '',
      riskTypes: risks,
      sourceTitle: title,
    });
    // The dataset is thin — no narrative, only branch, category, issue and
    // class — so the summary states exactly those four facts and nothing else.
    const summary = [
      `${productName}.`,
      `${orgLabel}${category ? ` · ${category}` : ''}.`,
      issue ? `Issue: ${issue}.` : '',
      recallClass ? `Recall class: ${recallClass}.` : '',
    ]
      .filter(Boolean)
      .join(' ')
      .slice(0, 420);
    const categorySource = category ? `${orgLabel} · ${category}` : orgLabel;

    out.push(
      finalizeRecord({
        recallId: recallIdFor('ca_recalls', item.NID),
        source: 'ca_recalls',
        sourceRecordId: item.NID,
        sourceUrl:
          item.URL && /^https?:\/\//i.test(item.URL)
            ? item.URL
            : `https://recalls-rappels.canada.ca/en/alert-recall/${encodeURIComponent(item.NID)}`,
        sourceLanguage: 'en',
        publishedAt: updated || isoDate(options.fetchedAt),
        jurisdiction: 'CA',
        notifyingCountry: 'Canada',
        title: composedTitle,
        summary,
        product: {
          name: productName.slice(0, 300),
          categorySource,
          description: issue ? `Issue: ${issue}` : undefined,
          images: [],
        },
        hazard: {
          riskTypes: risks,
          danger: issue ? `${issue}.` : `Recall notice published by ${orgLabel}.`,
          level: recallClass || undefined,
        },
        measures: [
          {
            measure: recallClass
              ? `Recall notice published by ${orgLabel} (Recall class ${recallClass})`
              : `Recall notice published by ${orgLabel}`,
          },
        ],
        consumerAction,
        legalBasis: [],
        status: 'open',
        match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
        provenance: {
          fetchedAt: options.fetchedAt,
          feedUrl: options.feedUrl,
          dataset: item.Organization || 'HCRSAMOpenData',
          sourceDetailId: item.NID,
        },
      })
    );
  }
  return out;
}

export async function fetchCanadaRecalls(): Promise<{
  ok: boolean;
  url: string;
  json: CanadaRawRecall[] | null;
  error?: string;
}> {
  const res = await fetchText(CANADA_RECALLS_URL, {
    accept: 'application/json',
    timeoutMs: 120_000,
    retries: 1,
  });
  if (!res.ok) return { ok: false, url: CANADA_RECALLS_URL, json: null, error: res.error || `HTTP ${res.status}` };
  try {
    const parsed = JSON.parse(res.body);
    if (!Array.isArray(parsed)) {
      return { ok: false, url: CANADA_RECALLS_URL, json: null, error: 'unexpected JSON shape' };
    }
    return { ok: true, url: CANADA_RECALLS_URL, json: parsed as CanadaRawRecall[] };
  } catch (error) {
    return { ok: false, url: CANADA_RECALLS_URL, json: null, error: `invalid JSON: ${(error as Error).message}` };
  }
}
