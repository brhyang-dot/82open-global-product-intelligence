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
 * Prints a per-source count table plus the normalized JSON of the first record,
 * which is how each adapter is checked against what the source actually serves.
 * A dry run needs no credentials: matching reports `unmatched` when the live
 * catalogue cannot be read.
 */
import { runIngest, type IngestSourceArg } from '../server/ingest/run';
import { RECALL_SOURCES } from '../server/ingest/types';

const sourceArg = (process.argv[2] || 'all') as IngestSourceArg;
const days = Number(process.argv[3] || 7);
const limit = Number(process.argv[4] || 2);
const sample = Number(process.argv[5] || 1);

if (sourceArg !== 'all' && sourceArg !== 'construction' && !RECALL_SOURCES.includes(sourceArg)) {
  console.error(`source must be one of: all, construction, ${RECALL_SOURCES.join(', ')}`);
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
