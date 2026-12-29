/**
 * Seoul Metropolitan Government — economy newsroom RSS (`news.seoul.go.kr/economy/feed`).
 *
 * A lightweight trigger, not a data source: the feed carries 10 mixed economy
 * posts and is read once per direct-buy run to notice when Seoul publishes a
 * new cross-border product safety inspection notice (e.g. “해외 온라인 플랫폼
 * 안전성 검사 부적합 제품 결과(26년 12월)”, 2026-12-21). The notice is logged in
 * the ingest report and state; the result rows themselves come from 소비자24,
 * which carries the same inspections as a structured table.
 */
import { decodeEntities, elementText, extractBlocks, isoDate } from '../text';
import { fetchText } from '../http';

export const SEOUL_ECONOMY_FEED = 'https://news.seoul.go.kr/economy/feed';

/** Titles that look like a cross-border product-safety inspection notice. */
export const SEOUL_SAFETY_NOTICE_PATTERN = /해외\s*온라인\s*플랫폼|해외직구|안전성\s*(검사|조사)|부적합\s*제품/;

export interface SeoulFeedItem {
  title: string;
  link: string;
  publishedAt: string;
}

function cleanTitle(raw: string | undefined): string {
  return decodeEntities(raw || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Every <item> of the feed, newest first as published. */
export function parseSeoulEconomyFeed(xml: string): SeoulFeedItem[] {
  const out: SeoulFeedItem[] = [];
  for (const block of extractBlocks(xml, 'item')) {
    const title = cleanTitle(elementText(block, 'title'));
    const link = elementText(block, 'link') || '';
    const pubRaw = elementText(block, 'pubDate') || elementText(block, 'upDate') || '';
    const publishedAt = isoDate(pubRaw.replace(/\//g, '-')) || pubRaw.slice(0, 10);
    if (!title || !link) continue;
    out.push({ title, link, publishedAt });
  }
  return out;
}

/** Feed items whose title names a cross-border product-safety inspection. */
export function detectSeoulSafetyNotices(xml: string): SeoulFeedItem[] {
  return parseSeoulEconomyFeed(xml).filter((item) => SEOUL_SAFETY_NOTICE_PATTERN.test(item.title));
}

export async function fetchSeoulSafetyNotices(): Promise<{
  ok: boolean;
  url: string;
  matched: SeoulFeedItem[];
  total: number;
  error?: string;
}> {
  const res = await fetchText(SEOUL_ECONOMY_FEED, {
    timeoutMs: 20_000,
    retries: 1,
    accept: 'application/rss+xml, application/xml, text/xml, */*',
    headers: { 'Accept-Language': 'ko-KR,ko;q=0.9' },
  });
  if (!res.ok) {
    return { ok: false, url: SEOUL_ECONOMY_FEED, matched: [], total: 0, error: res.error || `HTTP ${res.status}` };
  }
  const items = parseSeoulEconomyFeed(res.body);
  return {
    ok: true,
    url: SEOUL_ECONOMY_FEED,
    matched: items.filter((item) => SEOUL_SAFETY_NOTICE_PATTERN.test(item.title)),
    total: items.length,
  };
}
