/**
 * Direct-buy ingest (`POST /internal/ingest?source=directbuy`).
 *
 * Reads the newest posts of 소비자24 “해외직구 실태조사 및 점검 결과”, keeps only
 * posts newer than the stored cursor (번호 > lastPostNo), parses each post's
 * inspection table and upserts one `direct_buy` document per inspected product.
 * Also checks the Seoul economy RSS feed for a newly published inspection
 * notice and records it in the run report / ingest state.
 *
 * Run once by `source=all`? No: `directbuy` is its own endpoint (manual or a
 * weekly Cloud Scheduler job). The daily recall run is untouched.
 */
import type { DirectBuyIngestReport, DirectBuyRecord, SeoulNotice } from './directBuyTypes';
import {
  buildConsumer24Records,
  fetchConsumer24Detail,
  fetchConsumer24List,
  parseConsumer24Detail,
  parseConsumer24List,
  type Consumer24PostRef,
} from './adapters/consumer24Direct';
import { fetchSeoulSafetyNotices } from './adapters/seoulRss';
import {
  invalidateDirectBuyCache,
  readDirectBuyState,
  upsertDirectBuy,
  writeDirectBuyState,
} from './directBuyStore';
import { serviceToken } from './fsRest';

const MAX_PAGES = 9;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export interface DirectBuyRunOptions {
  dryRun?: boolean;
  /** List pages to scan (10 posts per page). Default 1 = the newest 10 posts. */
  pages?: number;
  /** Cap on rows handled in one run, mostly for verification runs. */
  limit?: number;
  /** Ignore the stored cursor and re-read every post on the scanned pages. */
  all?: boolean;
  /** Pause between detail requests, ms. Default 350. */
  pauseMs?: number;
  now?: Date;
}

function parseCursor(value: unknown): number | null {
  if (value === undefined || value === null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

export async function runDirectBuyIngest(options: DirectBuyRunOptions = {}): Promise<DirectBuyIngestReport> {
  const startedMs = Date.now();
  const now = options.now || new Date();
  const fetchedAt = now.toISOString();
  const dryRun = Boolean(options.dryRun);
  const pages = Math.max(1, Math.min(Math.floor(options.pages ?? 1), MAX_PAGES));
  const pauseMs = options.pauseMs ?? 350;

  const token = await serviceToken();
  const state = token ? await readDirectBuyState(token) : null;
  const cursorBefore = parseCursor(state?.cursor);

  const errors: string[] = [];
  const postsByNo = new Map<number, Consumer24PostRef>();
  let pagesScanned = 0;

  for (let page = 1; page <= pages; page += 1) {
    const list = await fetchConsumer24List(page);
    pagesScanned += 1;
    if (!list.ok) {
      errors.push(`list page ${page}: ${list.error || 'fetch failed'}`);
      break;
    }
    const pagePosts = parseConsumer24List(list.html);
    if (!pagePosts.length) {
      errors.push(`list page ${page}: no posts parsed`);
      break;
    }
    for (const post of pagePosts) postsByNo.set(post.postNo, post);
    // Stop paging once this page already lies wholly below the cursor: older
    // pages are older still.
    if (!options.all && cursorBefore !== null) {
      const newest = pagePosts[0].postNo;
      const oldest = pagePosts[pagePosts.length - 1].postNo;
      if (newest <= cursorBefore) break;
      if (oldest <= cursorBefore) break;
    }
  }

  const postsFound = postsByNo.size;
  const posts = Array.from(postsByNo.values()).sort((a, b) => b.postNo - a.postNo);
  // Oldest first: when the same product + result is published again in a later
  // post (same row id), the newest inspection row wins the upsert.
  const newPosts = (options.all || cursorBefore === null ? posts : posts.filter((post) => post.postNo > cursorBefore))
    .slice()
    .sort((a, b) => a.postNo - b.postNo);
  const postsSkipped = posts.length - newPosts.length;

  let records: DirectBuyRecord[] = [];
  for (let i = 0; i < newPosts.length; i += 1) {
    const post = newPosts[i];
    const detailRes = await fetchConsumer24Detail(post.bbsId);
    if (!detailRes.ok) {
      errors.push(`post ${post.bbsId} (${post.postNo}): ${detailRes.error || 'fetch failed'}`);
      continue;
    }
    const detail = parseConsumer24Detail(detailRes.html);
    const built = buildConsumer24Records(detail, {
      bbsId: post.bbsId,
      postNo: post.postNo,
      feedUrl: detailRes.url,
      fetchedAt,
    });
    if (!built.length) {
      errors.push(`post ${post.bbsId} (${post.postNo}): no inspection rows parsed`);
    }
    records.push(...built);
    if (i < newPosts.length - 1 && pauseMs > 0) await sleep(pauseMs);
  }

  if (options.limit && records.length > options.limit) records = records.slice(0, options.limit);
  const rowsParsed = records.length;

  // Seoul economy newsroom RSS: notice of a new safety inspection announcement.
  const seoul = await fetchSeoulSafetyNotices();
  const previousSeoul: string[] = Array.isArray(state?.seoulSeenLinks)
    ? (state!.seoulSeenLinks as unknown[]).map(String)
    : [];
  const seoulNotices: SeoulNotice[] = seoul.matched.map((item) => ({
    title: item.title,
    link: item.link,
    publishedAt: item.publishedAt,
  }));
  const newSeoulNotices = seoulNotices.filter((item) => !previousSeoul.includes(item.link));

  let created = 0;
  let updated = 0;
  let skipped = 0;

  if (!dryRun) {
    if (!token) {
      errors.push('no runtime service-account token: nothing written');
    } else {
      for (const record of records) {
        const { action } = await upsertDirectBuy(token, record);
        if (action === 'created') created += 1;
        else if (action === 'updated') updated += 1;
        else if (action === 'skipped') skipped += 1;
        else errors.push(`write failed: ${record.id}`);
      }
      invalidateDirectBuyCache();

      const processedMax = records.reduce((max, record) => Math.max(max, record.postNo), cursorBefore ?? 0);
      const cursorAfter = Math.max(cursorBefore ?? 0, processedMax);
      await writeDirectBuyState(token, {
        cursor: String(cursorAfter),
        seoulSeenLinks: Array.from(new Set([...previousSeoul, ...seoulNotices.map((item) => item.link)])).slice(-40),
        seoulNotices: seoulNotices.slice(0, 10),
        counters: { pagesScanned, postsFound, postsNew: newPosts.length, rowsParsed, created, updated, skipped },
        lastResult: { errors: errors.slice(0, 8), seoulNew: newSeoulNotices.slice(0, 10) },
      });
    }
  }

  const cursorAfter =
    dryRun || !token
      ? cursorBefore
      : Math.max(cursorBefore ?? 0, records.reduce((max, record) => Math.max(max, record.postNo), 0));

  return {
    source: 'directbuy',
    dryRun,
    startedAt: fetchedAt,
    finishedAt: new Date().toISOString(),
    pagesScanned,
    postsFound,
    postsNew: newPosts.length,
    postsSkipped,
    rowsParsed,
    created,
    updated,
    skipped,
    errors: errors.slice(0, 20),
    cursorBefore,
    cursorAfter,
    seoulRss: {
      ok: seoul.ok,
      matched: seoul.matched.length,
      notices: seoulNotices,
      error: seoul.error,
    },
    durationMs: Date.now() - startedMs,
    ...(dryRun ? { records: records.slice(0, 30) } : {}),
  };
}
