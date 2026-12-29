/**
 * Korea — 소비자24 “해외직구 실태조사 및 점검 결과” board (공정거래위원회·한국소비자원).
 *
 * The board is server-rendered HTML: a list page (10 posts per page, 82 posts
 * at the 2026-12-29 reading) and one detail page per post. Each detail page
 * carries the inspection result as an HTML table whose columns are:
 *
 *   구분 | 기관명 | 품목(제품) | 제품사진 | 제품정보 | 안전성조사 결과 | 유통 플랫폼
 *
 * One table row is one inspected product — that is a `DirectBuyRecord`. The
 * values come from 다기관 (서울시, 기후에너지환경부, 관세청, 국립전파연구원,
 * 산업통상자원부 국가표준원); the 기관명 column keeps the publishing agency.
 *
 * No API key and no form POST: plain GET of a public board. Requests are paced
 * by the caller (one detail page at a time).
 */
import { createHash } from 'crypto';
import type { DirectBuyRecord } from '../directBuyTypes';
import { cleanText, decodeEntities, extractBlocks, extractCells, firstImageSrc, stripHtml } from '../text';
import { fetchText } from '../http';

export const CONSUMER24_LIST_URL = 'https://www.consumer.go.kr/user/bbs/consumer/461/1078/bbsDataList.do';
export const CONSUMER24_VIEW_BASE = 'https://www.consumer.go.kr/user/bbs/consumer/461/1078/bbsDataView/';

export function consumer24ListUrl(page = 1): string {
  return `${CONSUMER24_LIST_URL}?page=${page}`;
}

export function consumer24ViewUrl(bbsId: string): string {
  return `${CONSUMER24_VIEW_BASE}${bbsId}.do`;
}

export interface Consumer24PostRef {
  /** Board number (번호): 82 is the newest post. */
  postNo: number;
  bbsId: string;
  title: string;
  publishedAt: string;
}

export interface Consumer24Row {
  seq: string;
  agency: string;
  category: string;
  productInfo: string;
  result: string;
  platform: string;
  imageUrl?: string;
}

export interface Consumer24Detail {
  title: string;
  publishedAt: string;
  rows: Consumer24Row[];
  legalBasis: string[];
  attachments: string[];
}

/** Collapse the board's full-width spaces and odd punctuation into one line. */
function cleanBoardText(value: string): string {
  return cleanText(decodeEntities(value).replace(/\u00a0|\u3000/g, ' ').replace(/\r?\n/g, ' '));
}

/** Parse the board list page: 번호, 제목, 배포일 and the bbsDataView link. */
export function parseConsumer24List(html: string): Consumer24PostRef[] {
  const out: Consumer24PostRef[] = [];
  const seen = new Set<string>();
  for (const row of extractBlocks(html, 'tr')) {
    const idMatch = row.match(/bbsDataView\/(\d+)\.do/);
    if (!idMatch) continue;
    const bbsId = idMatch[1];
    if (seen.has(bbsId)) continue;

    const anchor = row.match(/<a[^>]*bbsDataView[^>]*>([\s\S]*?)<\/a>/i);
    const title = cleanBoardText(stripHtml(anchor ? anchor[1] : ''));
    const dateMatch =
      row.match(/aria-label="배포일"[^>]*>\s*(\d{4}-\d{2}-\d{2})/) || row.match(/(20\d{2}-\d{2}-\d{2})/);
    const publishedAt = dateMatch ? dateMatch[1] : '';
    const noMatch = row.match(/aria-label="번호"[^>]*>\s*(\d+)\s*</) || row.match(/<td[^>]*>\s*(\d{1,4})\s*<\/td>/);
    const postNo = noMatch ? Number(noMatch[1]) : 0;
    if (!title) continue;

    seen.add(bbsId);
    out.push({ postNo, bbsId, title, publishedAt });
  }
  return out.sort((a, b) => b.postNo - a.postNo);
}

const HEADER_MAP: Array<{ key: keyof Omit<Consumer24Row, 'imageUrl'> | 'photo'; label: RegExp }> = [
  { key: 'seq', label: /^구분$/ },
  { key: 'agency', label: /^기관명$/ },
  { key: 'category', label: /^품목/ },
  { key: 'photo', label: /^제품\s*사진$/ },
  { key: 'productInfo', label: /^제품\s*정보$/ },
  { key: 'result', label: /^안[전정]성\s*(조사|검사)\s*결과$/ },
  { key: 'platform', label: /^유통\s*플랫폼$/ },
];

function headerKey(text: string): (typeof HEADER_MAP)[number]['key'] | null {
  const normalized = text.replace(/\s+/g, '');
  for (const def of HEADER_MAP) {
    if (def.label.test(normalized)) return def.key;
  }
  return null;
}

/** Parse one detail page: title, 배포일, the inspection table and notes. */
export function parseConsumer24Detail(html: string): Consumer24Detail {
  const titleMatch = html.match(/<div[^>]*class="[^"]*viewTit[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
  const pageTitle = html.match(/<title>([\s\S]*?)<\/title>/i);
  const title = cleanBoardText(stripHtml(titleMatch ? titleMatch[1] : pageTitle ? pageTitle[1].split('|')[0] : ''));

  const infoBlock = html.match(/<ul[^>]*class="[^"]*viewInfo[^"]*"[^>]*>([\s\S]*?)<\/ul>/i);
  const dateScope = infoBlock ? infoBlock[1] : html.slice(0, 120_000);
  const dateMatch = dateScope.match(/배포일[\s\S]{0,120}?(\d{4}-\d{2}-\d{2})/);
  const publishedAt = dateMatch ? dateMatch[1] : '';

  let rows: Consumer24Row[] = [];
  for (const table of extractBlocks(html, 'table')) {
    // The current posts have a 유통 플랫폼 column; older posts (e.g. 2025
    // 국가기술표준원 notices) have the same inspection table without that
    // column (the seller sits in 제품정보 as "판매업체: …"). Both are accepted:
    // the platform simply stays empty for the older layout.
    const tableText = stripHtml(table);
    // Some posts (e.g. 2025-12 기후부, bbsId 5114) misspell the result header
    // as “안정성검사 결과”; accept both spellings.
    if (!/안[전정]성\s*(조사|검사)\s*결과/.test(tableText)) continue;
    const hasPlatformColumn = /유통\s*플랫폼/.test(tableText);
    const hasInspectionColumns = /기관명/.test(tableText) && /품목/.test(tableText) && /제품\s*정보/.test(tableText);
    if (!hasPlatformColumn && !hasInspectionColumns) continue;

    const trs = extractBlocks(table, 'tr');
    let headers: Array<{ key: (typeof HEADER_MAP)[number]['key'] | null; raw: string }> | null = null;
    const parsed: Consumer24Row[] = [];

    for (const tr of trs) {
      const cells = extractCells(tr);
      if (!cells.length) continue;
      const texts = cells.map((cell) => cleanBoardText(stripHtml(cell)));
      const looksLikeHeader = cells.some((cell) => /<th[\s>]/i.test(cell)) || texts.includes('구분');
      if (!headers) {
        if (looksLikeHeader) {
          headers = texts.map((text) => ({ key: headerKey(text), raw: text }));
        }
        continue;
      }
      // A repeated header row (some tables repeat it per section) is skipped.
      if (looksLikeHeader && texts.some((text) => /^유통\s*플랫폼$/.test(text))) continue;
      if (cells.length < 5) continue;

      const pick = (key: (typeof HEADER_MAP)[number]['key']): { text: string; cell: string; index: number } => {
        const index = headers!.findIndex((h) => h.key === key);
        if (index < 0 || index >= cells.length) return { text: '', cell: '', index: -1 };
        return { text: texts[index], cell: cells[index], index };
      };

      const agency = pick('agency').text;
      const category = pick('category').text;
      const productInfo = pick('productInfo').text;
      const result = pick('result').text;
      const platform = pick('platform').text;
      const seq = pick('seq').text;
      const photo = pick('photo');
      if (!result && !productInfo && !category) continue;

      const imageUrl = photo.index >= 0 ? firstImageSrc(photo.cell, 'https://www.consumer.go.kr') : undefined;
      parsed.push({
        seq: /^\d+$/.test(seq) ? seq : String(parsed.length + 1),
        agency,
        category,
        productInfo,
        result,
        platform,
        imageUrl,
      });
    }

    if (parsed.length) {
      rows = parsed;
      break;
    }
  }

  // Notes above the table, e.g. “시험기준: 제한물질․금지물질의 지정(금속장신구 용도)”.
  const legalBasis: string[] = [];
  const noteRe = /<(p|div)[^>]*>([\s\S]{0,80}?(?:시험\s*기준|시험기준)[\s\S]{0,260}?)<\/\1>/gi;
  let note: RegExpExecArray | null;
  while ((note = noteRe.exec(html)) !== null) {
    const text = cleanBoardText(stripHtml(note[2]));
    if (text && text.length <= 300 && !legalBasis.includes(text)) legalBasis.push(text);
  }

  const attachments: string[] = [];
  const fileRe = /fileDownLoad\/(\d+)\.do/g;
  let file: RegExpExecArray | null;
  while ((file = fileRe.exec(html)) !== null) {
    const url = `https://www.consumer.go.kr/common/proc/consumer/bbs/461/fileDownLoad/${file[1]}.do`;
    if (!attachments.includes(url)) attachments.push(url);
  }

  return { title, publishedAt, rows, legalBasis: legalBasis.slice(0, 3), attachments: attachments.slice(0, 5) };
}

function rowHash(parts: string[]): string {
  return createHash('sha1').update(parts.join('|')).digest('hex').slice(0, 8);
}

function clip(text: string, max: number): string {
  const clean = cleanText(text);
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

export function splitPlatforms(raw: string): string[] {
  if (!raw.trim()) return [];
  return Array.from(
    new Set(
      raw
        .split(/[,，/·|]/)
        .map((part) => cleanText(part))
        .filter((part) => part.length > 0 && part.length <= 40)
    )
  ).slice(0, 6);
}

/**
 * Turn one parsed detail page into `DirectBuyRecord`s — one per inspection row.
 * Stable id: `c24-{bbsId}-{hash of agency+category+product+platform+result}` so
 * the same row is updated in place when a post is re-read.
 */
export function buildConsumer24Records(
  detail: Consumer24Detail,
  options: { bbsId: string; postNo: number; feedUrl: string; fetchedAt: string }
): DirectBuyRecord[] {
  const out: DirectBuyRecord[] = [];
  const publishedAt = detail.publishedAt || options.fetchedAt.slice(0, 10);
  for (const row of detail.rows) {
    const platformsRaw = splitPlatforms(row.platform);
    const hash = rowHash([row.agency, row.category, row.productInfo, row.platform, row.result]);
    const id = `c24-${options.bbsId}-${hash}`;
    const agencyLabel = row.agency || '';
    const productLabel = row.productInfo || row.category || '제품';
    const shortResult = clip(row.result, 90);
    const title = clip(`[${agencyLabel}] ${row.category} ${productLabel} — ${shortResult}`, 190);
    const summary = clip(
      `${agencyLabel ? `[${agencyLabel}] ` : ''}${row.category} ${productLabel}${
        platformsRaw.length ? ` · 유통: ${platformsRaw.join(', ')}` : ''
      } — ${row.result}`,
      420
    );
    out.push({
      id,
      source: 'kr_consumer24',
      sourceRecordId: `${options.bbsId}-${row.seq}`,
      bbsId: options.bbsId,
      postNo: options.postNo,
      sourceUrl: options.feedUrl,
      publishedAt,
      agency: row.agency,
      postTitle: detail.title,
      category: row.category,
      productInfo: row.productInfo,
      platformsRaw,
      result: row.result,
      imageUrl: row.imageUrl,
      legalBasis: detail.legalBasis.length ? detail.legalBasis : undefined,
      title,
      summary,
      fetchedAt: options.fetchedAt,
    });
  }
  return out;
}

const BOARD_HEADERS = {
  Accept: 'text/html,application/xhtml+xml',
  'Accept-Language': 'ko-KR,ko;q=0.9',
};

export async function fetchConsumer24List(
  page: number
): Promise<{ ok: boolean; url: string; html: string; error?: string }> {
  const url = consumer24ListUrl(page);
  const res = await fetchText(url, { timeoutMs: 30_000, retries: 1, headers: BOARD_HEADERS });
  return { ok: res.ok, url, html: res.body, error: res.ok ? undefined : res.error || `HTTP ${res.status}` };
}

export async function fetchConsumer24Detail(
  bbsId: string
): Promise<{ ok: boolean; url: string; html: string; error?: string }> {
  const url = consumer24ViewUrl(bbsId);
  const res = await fetchText(url, { timeoutMs: 30_000, retries: 1, headers: BOARD_HEADERS });
  return { ok: res.ok, url, html: res.body, error: res.ok ? undefined : res.error || `HTTP ${res.status}` };
}
