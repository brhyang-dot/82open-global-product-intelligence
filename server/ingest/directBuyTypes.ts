/**
 * One 소비자24 “해외직구 실태조사 및 점검 결과” inspection row, as stored in
 * the `direct_buy` collection.
 *
 * Kept apart from `recalls`: a consumer24 row is an inspection result (품목,
 * 유통 플랫폼, 안전성조사 결과), not a recall notice, and the recall family of
 * pages (`/recall`, `/recall/:id`, the recall sitemap entries) stays exactly as
 * it was. The `/direct-buy` hub reads both collections and derives its table
 * rows from them (see src/data/directBuy.ts).
 */
export interface DirectBuyRecord {
  /** `c24-{bbsId}-{hash8}` — stable across runs for the same row. */
  id: string;
  source: 'kr_consumer24';
  /** `{bbsId}-{seq}` — the board post and the row's 구분 number. */
  sourceRecordId: string;
  bbsId: string;
  /** Board post number (번호): 82 is the newest post; used as the ingest cursor. */
  postNo: number;
  /** Detail page URL on consumer.go.kr. */
  sourceUrl: string;
  /** 배포일, YYYY-MM-DD. */
  publishedAt: string;
  /** 기관명 as published (서울시, 기후에너지환경부, 관세청 …). */
  agency: string;
  /** Post title as published, e.g. `[기후부] 해외직구제품 안전성 조사 결과`. */
  postTitle: string;
  /** 품목(제품) as published, e.g. 반지 / 완구 / 방향제. */
  category: string;
  /** 제품정보 as published (product name). */
  productInfo: string;
  /** 유통 플랫폼 as published, e.g. ["알리익스프레스"]. */
  platformsRaw: string[];
  /** 안전성조사 결과 as published (the full cell text). */
  result: string;
  imageUrl?: string;
  /** 시험기준 / standards quoted by the board post, when present. */
  legalBasis?: string[];
  title: string;
  summary: string;
  fetchedAt: string;
  firstSeenAt?: string;
  updatedAt?: string;
  contentHash?: string;
}

/** 서울시 보도자료 RSS 감지 결과 (신규 안전성 검사 공지). */
export interface SeoulNotice {
  title: string;
  link: string;
  publishedAt: string;
}

export interface DirectBuyIngestReport {
  source: 'directbuy';
  dryRun: boolean;
  startedAt: string;
  finishedAt: string;
  /** Board pages read in this run. */
  pagesScanned: number;
  /** Posts found on those pages; postsNew were newer than the stored cursor. */
  postsFound: number;
  postsNew: number;
  postsSkipped: number;
  rowsParsed: number;
  created: number;
  updated: number;
  skipped: number;
  errors: string[];
  cursorBefore: number | null;
  cursorAfter: number | null;
  seoulRss: {
    ok: boolean;
    matched: number;
    notices: SeoulNotice[];
    error?: string;
  };
  durationMs: number;
  /** Present in dry-run: the normalized rows, so they can be inspected. */
  records?: DirectBuyRecord[];
}
