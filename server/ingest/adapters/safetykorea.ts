/**
 * Korea — 제품안전정보센터 (safetykorea.kr) domestic recall board.
 *
 * There is no keyless JSON here: the official Open API needs a submitted
 * application form. The board itself is server-rendered and its table already
 * carries what this catalogue needs — 제품명, 모델명, 사업자명, 리콜종류,
 * 바코드번호, 공표일 — so the adapter posts the board's own public-date filter
 * (`selectedOption=6`) and reads the first page or two of the result.
 *
 * Robots: `https://www.safetykorea.kr/robots.txt` is `User-agent: * / Allow: /`.
 * Politeness is enforced by the caller: one run, at most two pages.
 */
import type { RecallRecord } from '../types';
import { cleanText, extractBlocks, extractCells, firstImageAlt, firstImageSrc, isoDate, stripHtml } from '../text';
import {
  composeTitleAndSummary,
  extractLegalBasis,
  extractModelFromText,
  finalizeRecord,
  firstValidGtin,
  modelFieldValue,
  modelTokens,
  recallIdFor,
  riskTypesFromText,
} from '../normalize';


const BOARD_URL = 'https://www.safetykorea.kr/recall/recallBoard';

function ymd(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}${m}${d}`;
}

/** `기본모델:ZP4620 파생모델:ZP2965, ZP2966` -> ['ZP4620','ZP2965','ZP2966'] */
export function parseKoreanModels(raw: string | undefined): { primary?: string; all: string[] } {
  if (!raw) return { all: [] };
  const text = cleanText(stripHtml(raw.replace(/-->\s*$/g, ' ')).replace(/-+>/g, ' '));
  const baseMatch = text.match(/기본\s*모델\s*[:：]?\s*([^\s,;/]+)/);
  const derivedMatch = text.match(/파생\s*모델\s*[:：]?\s*([\s\S]+)$/);
  const candidates: string[] = [];
  if (baseMatch) candidates.push(baseMatch[1]);
  if (derivedMatch) {
    for (const token of derivedMatch[1].split(/[,;/]/)) {
      const value = cleanText(token).replace(/[()].*$/, '');
      if (value) candidates.push(value);
    }
  }
  if (candidates.length === 0) {
    for (const token of text.split(/[,;/]/)) {
      const value = cleanText(token);
      if (value) candidates.push(value);
    }
  }
  const unique = Array.from(new Set(candidates.map((c) => c.trim()).filter(Boolean))).slice(0, 12);
  const primary = modelFieldValue(baseMatch?.[1] || unique[0]);
  return { primary: primary || undefined, all: unique };
}

export function parseSafetyKoreaBoard(
  html: string,
  options: { feedUrl: string; fetchedAt: string }
): RecallRecord[] {
  const tableStart = html.indexOf('tb_list');
  const scope = tableStart >= 0 ? html.slice(tableStart) : html;
  const rows = extractBlocks(scope, 'tr');
  const records: RecallRecord[] = [];

  for (const row of rows) {
    const uid = row.match(/goDetail\('(\d+)'\)/)?.[1] || row.match(/name="recallUid"\s+value="(\d+)"/)?.[1];
    if (!uid) continue;
    const cells = extractCells(row);
    if (cells.length < 7) continue;

    const productName = cleanText(stripHtml(cells[2])) || 'Unknown product';
    const modelCell = cells[3];
    const company = cleanText(stripHtml(cells[4]));
    const recallKind = cleanText(stripHtml(cells[5]));
    const barcodeCell = cleanText(stripHtml(cells[6]));
    const published = isoDate(cleanText(stripHtml(cells[7] || ''))) || isoDate(options.fetchedAt);

    const { primary, all } = parseKoreanModels(modelCell);
    const modelFromText = !primary;
    const model = primary || modelFieldValue(extractModelFromText(cleanText(stripHtml(modelCell))));
    const modelList = modelTokens(`${model || ''} ${all.join(' ')}`);
    const barcode = firstValidGtin([barcodeCell, ...barcodeCell.split(/[,;/\s]+/)]);
    const image = firstImageSrc(cells[1], 'https://www.safetykorea.kr');
    const imageAlt = firstImageAlt(cells[1]);
    const risks = riskTypesFromText(productName);

    const { title, summary } = composeTitleAndSummary({
      productName,
      brand: company || undefined,
      model: model || undefined,
      danger: recallKind ? `Recall type published by the authority: ${recallKind}.` : '',
      riskTypes: risks,
    });

    records.push(
      finalizeRecord({
        recallId: recallIdFor('kr_safetykorea', uid),
        source: 'kr_safetykorea',
        sourceRecordId: uid,
        // The board has no addressable detail URL (the detail is an AJAX POST),
        // so the citation points at the board itself and the uid is kept beside it.
        sourceUrl: BOARD_URL,
        sourceLanguage: 'ko',
        publishedAt: published,
        jurisdiction: 'KR',
        notifyingCountry: '대한민국 (제품안전정보센터)',
        title,
        summary,
        product: {
          name: productName,
          brand: company || undefined,
          model: model || undefined,
          models: modelList.length ? modelList : undefined,
          modelFromText,
          barcode,
          categorySource: recallKind || undefined,
          description: cleanText(stripHtml(modelCell.replace(/-->\s*$/g, ' '))) || undefined,
          images: image ? [{ url: image, caption: imageAlt }] : [],
        },
        hazard: {
          riskTypes: risks,
          danger: recallKind
            ? `공표된 리콜 유형: ${recallKind}. 위해 내용은 원문(제품안전정보센터)에서 확인하세요.`
            : '',
        },
        measures: [{ measure: recallKind || '리콜 공표' }],
        consumerAction: undefined,
        legalBasis: extractLegalBasis(`${productName} ${recallKind}`),
        status: 'open',
        match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
        provenance: {
          fetchedAt: options.fetchedAt,
          feedUrl: options.feedUrl,
          sourceDetailId: uid,
        },
      })
    );
  }

  return records;
}

/**
 * Read the board for a publication window. `pages` is capped at 2 on purpose:
 * one page is 10 rows and a fortnight of Korean recalls fits in one.
 */
export async function fetchSafetyKorea(
  from: Date,
  to: Date,
  pages = 1
): Promise<{ ok: boolean; url: string; html: string; pages: number; error?: string }> {
  const safePages = Math.max(1, Math.min(pages, 2));
  let combined = '';
  let ok = false;
  let error: string | undefined;

  for (let pageNo = 0; pageNo < safePages; pageNo += 1) {
    const body = new URLSearchParams({
      selectedOption: '6',
      startDate: ymd(from),
      endDate: ymd(to),
      pageNo: String(pageNo),
    });
    // The board's own filter is a POST form (its page script builds exactly this
    // body), so this one request is issued directly rather than through fetchText.
    const post = await fetch(BOARD_URL, {
      method: 'POST',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; 82OPEN-RecallIngest/1.0; +https://portal.82shops.com/methodology)',
        'Content-Type': 'application/x-www-form-urlencoded',
        Referer: BOARD_URL,
        Accept: 'text/html,application/xhtml+xml',
      },
      body: body.toString(),
      cache: 'no-store',
      redirect: 'follow',
      signal: AbortSignal.timeout(30_000),
    }).catch((err: Error) => {
      error = err.message;
      return null;
    });
    if (!post) break;
    if (!post.ok) {
      error = `HTTP ${post.status}`;
      break;
    }
    combined += await post.text();
    ok = true;
  }

  return { ok, url: BOARD_URL, html: combined, pages: safePages, error };
}
