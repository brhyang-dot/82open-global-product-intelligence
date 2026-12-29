/**
 * Operator dry run: fetch and normalize without writing anything.
 *
 *   npm run ingest:dry -- eu_safety_gate 7 3
 *   npx tsx scripts/ingest-dry-run.ts us_cpsc 14 2
 *   npx tsx scripts/ingest-dry-run.ts construction 30 5
 *
 * `construction` is the Building & Construction backfill sweep across EU Safety
 * Gate, US CPSC, Health Canada and UK OPSS (see run.ts).
 *
 *   npx tsx scripts/ingest-dry-run.ts directbuy 1 5 2
 *
 * `directbuy` reads the 소비자24 해외직구 실태조사 board (page argument = list
 * pages to scan, 10 posts each) plus the Seoul economy RSS notice check, and
 * writes nothing (see runDirectBuy.ts).
 *
 * Prints a per-source count table plus the normalized JSON of the first record,
 * which is how each adapter is checked against what the source actually serves.
 * A dry run needs no credentials: matching reports `unmatched` when the live
 * catalogue cannot be read.
 */
import { runIngest, type IngestSourceArg } from '../server/ingest/run';
import { runDirectBuyIngest } from '../server/ingest/runDirectBuy';
import { RECALL_SOURCES } from '../server/ingest/types';

const sourceArg = (process.argv[2] || 'all') as IngestSourceArg | 'directbuy';
const days = Number(process.argv[3] || 7);
const limit = Number(process.argv[4] || 2);
const sample = Number(process.argv[5] || 1);

if (sourceArg === 'directbuy') {
  const report = await runDirectBuyIngest({ dryRun: true, pages: Math.max(1, days), limit: limit > 0 ? limit : undefined });
  console.log(
    `directbuy dry run · pages ${report.pagesScanned} · posts found ${report.postsFound} · new ${report.postsNew} · skipped ${report.postsSkipped} · rows ${report.rowsParsed} · cursor ${report.cursorBefore ?? 'none'} → ${report.cursorAfter ?? 'none'} · ${report.durationMs}ms`
  );
  console.log(`  서울시 RSS: ok=${report.seoulRss.ok} matched=${report.seoulRss.matched}`);
  for (const notice of report.seoulRss.notices) console.log(`    - ${notice.publishedAt} ${notice.title} ${notice.link}`);
  for (const error of report.errors) console.log(`  ! ${error}`);
  for (const record of (report.records || []).slice(0, sample)) {
    console.log(JSON.stringify(record, null, 1));
  }
  process.exit(0);
}

if (sourceArg !== 'all' && sourceArg !== 'construction' && !RECALL_SOURCES.includes(sourceArg)) {
  console.error(`source must be one of: all, construction, directbuy, ${RECALL_SOURCES.join(', ')}`);
  process.exit(2);
}

const report = await runIngest({ source: sourceArg, dryRun: true, days, limit });

console.log(
  `dry run · window ${report.window.from} → ${report.window.to} · tokens: ${
    report.sourceTokenPresent ? 'service account' : 'none (matching disabled)'
  }`
);
for (const result of report.results) {
  console.log(
    `\n[${result.source}] fetched ${result.fetched} · parsed ${result.parsed} · matched ${result.matched} · probable ${result.probable} · unmatched ${result.unmatched} · ${result.durationMs}ms`
  );
  console.log(`  feed: ${result.feedUrl}`);
  for (const error of result.errors) console.log(`  ! ${error}`);
  for (const record of (result.records || []).slice(0, sample)) {
    console.log(JSON.stringify(record, null, 1));
  }
}
console.log('\ntotals', JSON.stringify(report.totals));
