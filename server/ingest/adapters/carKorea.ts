/**
 * Korea — 국토교통부 자동차리콜센터 (car.go.kr), the Ministry of Land,
 * Infrastructure and Transport's vehicle recall register.
 *
 * No key exists for this board: its list and detail views are POST forms that
 * the site's own script posts (`/ri/stat/list.do`, `/ri/stat/detail.do` with
 * `recallId` + `ctype=O`). Both answer plain server-rendered HTML, so the
 * adapter replays the same two form posts a visitor's browser makes:
 *
 *   1. list — the board's own 신문공고일자 (notice date) filter, 5 rows a page;
 *   2. detail — one post per row for 작성일, 제작사, 차명, 생산기간, 시정기간,
 *      대상수량, 장치분류, 결함내용, 시정방법, 기타문의.
 *
 * Politeness: pages are read until the reported total is covered (capped), and
 * detail posts are sequential with a short pause — roughly one request a second.
 * The detail view has no shareable URL (GET is 405), so the citation points at
 * the public register and the recall id is kept in provenance.
 */
import type { RecallMeasure, RecallRecord } from '../types';
import { cleanText, isoDate, stripHtml } from '../text';
import {
  composeTitleAndSummary,
  extractLegalBasis,
  finalizeRecord,
  recallIdFor,
  riskTypesFromText,
} from '../normalize';

export const CAR_KOREA_LIST_URL = 'https://www.car.go.kr/ri/stat/list.do';
export const CAR_KOREA_DETAIL_URL = 'https://www.car.go.kr/ri/stat/detail.do';

const USER_AGENT =
  'Mozilla/5.0 (compatible; 82OPEN-RecallIngest/1.0; +https://portal.82shops.com/methodology)';

export interface CarKoreaListItem {
  recallId: string;
  ctype: string;
  title: string;
  authority: string;
  /** The date the board prints beside the row (시정개시일). */
  date: string;
}

export interface CarKoreaDetail {
  subject: string;
  writtenAt?: string;
  authority?: string;
  maker?: string;
  carName?: string;
  productionPeriod?: string;
  remedyPeriod?: string;
  quantity?: string;
  deviceClass?: string;
  defect?: string;
  remedy?: string;
  contact?: string;
}

function ymd(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/** The list page fragment → one item per recall row. */
export function parseCarKoreaList(html: string): { items: CarKoreaListItem[]; total: number; pages: number } {
  const items: CarKoreaListItem[] = [];
  const re =
    /detailView\('(\d+)','(\w+)'\)[\s\S]*?<strong>([\s\S]*?)<\/strong>[\s\S]*?<ol>([\s\S]*?)<\/ol>/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const withoutBadge = match[3].replace(/<span[^>]*>[\s\S]*?<\/span>/gi, ' ');
    const title = stripHtml(withoutBadge);
    const cells = Array.from(match[4].matchAll(/<li>([\s\S]*?)<\/li>/g)).map((m) => stripHtml(m[1]));
    if (!title) continue;
    items.push({
      recallId: match[1],
      ctype: match[2],
      title,
      authority: cells[0] || '국토교통부',
      date: isoDate(cells[1]) || '',
    });
  }
  const total = Number(html.match(/전체\s*<span[^>]*>(\d+)<\/span>/)?.[1] || items.length);
  const pages = Number(html.match(/<span[^>]*>\d+\/\d+<\/span>|페이지[\s\S]{0,80}?(\d+)\s*\/\s*\d+/)?.[1] || 1);
  return { items, total, pages };
}

/** The detail fragment → the labelled fields as the ministry publishes them. */
export function parseCarKoreaDetail(html: string): CarKoreaDetail {
  const subject = stripHtml(html.match(/<div class="subject">([\s\S]*?)<\/div>/)?.[1] || '');
  const writtenAt = isoDate(stripHtml(html.match(/<dt>\s*작성일\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/)?.[1] || ''));
  const authority = stripHtml(html.match(/<dt>\s*출처\s*<\/dt>\s*<dd>([\s\S]*?)<\/dd>/)?.[1] || '');

  const fields = new Map<string, string>();
  const rowRe = /<th[^>]*>([\s\S]*?)<\/th>\s*<td[^>]*>([\s\S]*?)<\/td>/gi;
  let match: RegExpExecArray | null;
  while ((match = rowRe.exec(html)) !== null) {
    const key = stripHtml(match[1]);
    const value = stripHtml(match[2]);
    if (key && value && !fields.has(key)) fields.set(key, value);
  }

  const pick = (...keys: string[]) => {
    for (const key of keys) {
      const value = fields.get(key);
      if (value) return value;
    }
    return undefined;
  };

  return {
    subject,
    writtenAt: writtenAt || undefined,
    authority: authority || undefined,
    maker: pick('제작(수입)사', '제작사', '수입사'),
    carName: pick('차명'),
    productionPeriod: pick('생산기간'),
    remedyPeriod: pick('시정기간'),
    quantity: pick('대상수량'),
    deviceClass: pick('장치분류'),
    defect: pick('결함내용'),
    remedy: pick('시정방법'),
    contact: pick('기타문의'),
  };
}

/** "(주)그래" → "그래", "비엠더블유코리아(주)" → "비엠더블유코리아". */
export function cleanKoreanCompany(value: string | undefined): string | undefined {
  const cleaned = (value || '')
    .replace(/\(주\)|\(유\)|㈜|주식회사|유한회사|유한책임회사/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || undefined;
}

function firstDay(period: string | undefined): string | undefined {
  const match = (period || '').match(/(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : undefined;
}

export function parseCarKoreaRecord(
  item: CarKoreaListItem,
  detail: CarKoreaDetail,
  options: { feedUrl: string; fetchedAt: string }
): RecallRecord {
  const publishedAt = detail.writtenAt || item.date || isoDate(options.fetchedAt);
  const brand = cleanKoreanCompany(detail.maker);
  const carName = cleanText(detail.carName || '') || item.title.replace(/^\[[^\]]+\]\s*/, '').split(' - ')[0].trim();
  const defect = cleanText(detail.defect || '');
  const remedy = cleanText(detail.remedy || '');
  const risks = riskTypesFromText(`${item.title} ${defect}`);
  const { title, summary } = composeTitleAndSummary({
    productName: carName || '자동차',
    brand,
    danger: defect,
    riskTypes: risks,
    sourceTitle: item.title,
  });
  const descriptionParts = [
    detail.deviceClass ? `장치분류: ${detail.deviceClass}` : '',
    detail.productionPeriod ? `생산기간: ${detail.productionPeriod}` : '',
    detail.remedyPeriod ? `시정기간: ${detail.remedyPeriod}` : '',
    detail.quantity ? `대상수량: ${detail.quantity}` : '',
    detail.maker ? `제작(수입)사: ${detail.maker}` : '',
  ].filter(Boolean);
  const measures: RecallMeasure[] = remedy
    ? [{ operator: brand, measure: remedy, effectiveDate: firstDay(detail.remedyPeriod) }]
    : [{ operator: brand, measure: '국토교통부 리콜 공표 (시정방법은 원문 참조)', effectiveDate: firstDay(detail.remedyPeriod) }];

  return finalizeRecord({
    recallId: recallIdFor('kr_car', item.recallId),
    source: 'kr_car',
    sourceRecordId: item.recallId,
    // The detail page is POST-only; the register the notice is published on is the citation.
    sourceUrl: CAR_KOREA_LIST_URL,
    sourceLanguage: 'ko',
    publishedAt,
    jurisdiction: 'KR',
    notifyingCountry: '대한민국 (국토교통부)',
    title,
    summary,
    product: {
      name: carName || '자동차',
      brand,
      categorySource: '자동차',
      description: descriptionParts.join(' · ') || undefined,
      units: detail.quantity || undefined,
      images: [],
    },
    hazard: {
      riskTypes: risks,
      danger: defect || '결함 내용은 원문(자동차리콜센터)에서 확인하세요.',
    },
    measures,
    consumerAction: detail.contact || remedy || undefined,
    legalBasis: extractLegalBasis(`${defect} ${remedy}`),
    status: 'open',
    match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
    provenance: {
      fetchedAt: options.fetchedAt,
      feedUrl: options.feedUrl,
      sourceDetailId: item.recallId,
    },
  });
}

async function postForm(url: string, fields: Record<string, string>): Promise<{ ok: boolean; status: number; body: string; error?: string }> {
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'User-Agent': USER_AGENT,
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: CAR_KOREA_LIST_URL,
        Accept: 'text/html,application/xhtml+xml',
      },
      body: new URLSearchParams(fields).toString(),
      cache: 'no-store',
      redirect: 'follow',
      signal: AbortSignal.timeout(30_000),
    });
    const body = await res.text();
    return { ok: res.ok, status: res.status, body, error: res.ok ? undefined : `HTTP ${res.status}` };
  } catch (error) {
    return { ok: false, status: 0, body: '', error: (error as Error).message };
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * The register answers 403 with "사용량 증가로 인해 사용이 중지되었습니다" when a
 * burst crosses its usage quota (measured 2026-12-18: about 3 requests in 5 s
 * pass, the next ones are refused for a few seconds). A refused request is
 * waited out and retried — twice, with a longer pause each time.
 */
async function postFormPolitely(
  url: string,
  fields: Record<string, string>
): Promise<{ ok: boolean; status: number; body: string; error?: string }> {
  const waits = [5_000, 12_000];
  let res = await postForm(url, fields);
  const throttled = () => !res.ok && (res.status === 429 || res.status === 503 || (res.status === 403 && /사용량|중지/.test(res.body)));
  for (const wait of waits) {
    if (!throttled()) break;
    await sleep(wait);
    res = await postForm(url, fields);
  }
  return res;
}

/**
 * Read the notice-date window. `maxPages` bounds the list walk (5 rows a page)
 * and `maxDetails` the detail posts; both are far above a normal fortnight.
 */
export async function fetchCarKorea(
  from: Date,
  to: Date,
  options: { maxPages?: number; maxDetails?: number } = {}
): Promise<{
  ok: boolean;
  url: string;
  items: CarKoreaListItem[];
  pairs: Array<{ item: CarKoreaListItem; detail: CarKoreaDetail }>;
  errors: string[];
}> {
  const maxPages = Math.max(1, Math.min(options.maxPages ?? 8, 20));
  const maxDetails = Math.max(1, Math.min(options.maxDetails ?? 40, 60));
  const listFields: Record<string, string> = {
    ctype: '',
    searchOriginalMakerName: '',
    searchOriginalMakerCode: '',
    searchProductName: '',
    searchFromDate: ymd(from),
    searchToDate: ymd(to),
  };
  const items: CarKoreaListItem[] = [];
  const pairs: Array<{ item: CarKoreaListItem; detail: CarKoreaDetail }> = [];
  const errors: string[] = [];
  let ok = false;
  let total = Infinity;

  for (let page = 1; page <= maxPages && items.length < total; page += 1) {
    if (page > 1) await sleep(1_500);
    const res = await postFormPolitely(CAR_KOREA_LIST_URL, { ...listFields, currentPageNo: String(page) });
    if (!res.ok) {
      errors.push(`list p${page}: ${res.error}`);
      break;
    }
    ok = true;
    const parsed = parseCarKoreaList(res.body);
    total = parsed.total;
    if (!parsed.items.length) break;
    items.push(...parsed.items);
    if (parsed.items.length < 5) break;
  }

  // Detail posts are paced 1.5 s apart (about 40 requests a minute at most).
  // A refused row is retried after a wait; the walk stops after two rows that
  // still fail rather than hammering a quota-limited register.
  const seen = new Set<string>();
  let consecutiveFailures = 0;
  for (const item of items.slice(0, maxDetails)) {
    if (seen.has(item.recallId)) continue;
    if (consecutiveFailures >= 2) break;
    seen.add(item.recallId);
    const res = await postFormPolitely(CAR_KOREA_DETAIL_URL, {
      currentPageNo: '1',
      ctype: item.ctype,
      recallId: item.recallId,
    });
    if (!res.ok) {
      errors.push(`detail ${item.recallId}: ${res.error || (res.status === 403 ? 'HTTP 403 (usage quota)' : 'failed')}`);
      consecutiveFailures += 1;
      await sleep(1_500);
      continue;
    }
    consecutiveFailures = 0;
    pairs.push({ item, detail: parseCarKoreaDetail(res.body) });
    await sleep(1_500);
  }

  return { ok, url: CAR_KOREA_LIST_URL, items, pairs, errors };
}
