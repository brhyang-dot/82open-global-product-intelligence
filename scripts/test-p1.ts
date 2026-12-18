/**
 * Tests for the P1 pages: the statistics hub, the product check and the
 * contributor-name repair.
 *
 * Everything runs on a small hand-built set of records, so the expected numbers
 * are stated in the test rather than read back from the code under test.
 */
import { computeRecallStats } from '../server/recallStats';
import { runRecallCheck, looksLikeGtin } from '../server/recallCheck';
import { statsPageMeta, checkPageMeta } from '../server/recallP1Seo';
import { repairedContributorName } from '../server/ingest/repairContributors';
import { buildSitemap } from '../server/seo';
import { P1_COPY } from '../src/data/portalP1Copy';
import type { RecallRecord } from '../server/ingest/types';

let pass = 0;
let fail = 0;

function check(name: string, condition: boolean, detail?: string) {
  if (condition) {
    pass += 1;
    console.log(`  ok   ${name}`);
  } else {
    fail += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function checkEqual<T>(name: string, actual: T, expected: T) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), `got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`);
}

let counter = 0;
type RecOverrides = Omit<Partial<RecallRecord>, 'product' | 'hazard'> & {
  product?: Partial<RecallRecord['product']>;
  hazard?: Partial<RecallRecord['hazard']>;
};

function rec(overrides: RecOverrides = {}): RecallRecord {
  counter += 1;
  const { product, hazard, ...rest } = overrides;
  const baseProduct: RecallRecord['product'] = {
    name: 'Stair gate',
    brand: 'Acme',
    model: `AC-${counter}00`,
    models: [`AC-${counter}00`],
    categorySource: 'Toys',
    images: [],
  };
  const baseHazard: RecallRecord['hazard'] = { riskTypes: ['Choking'], danger: 'Small parts detach.' };
  const base: RecallRecord = {
    recallId: `test-${counter}`,
    source: 'eu_safety_gate',
    sourceRecordId: `SR/${counter}/26`,
    sourceUrl: `https://example.org/alert/${counter}`,
    sourceLanguage: 'en',
    publishedAt: '2026-12-08',
    jurisdiction: 'EU',
    notifyingCountry: 'Germany',
    countryOfOrigin: 'Germany',
    title: `Stair gate ${counter} (Acme) model AC-${counter}00`,
    summary: 'Stair gate by Acme. Risk: Choking.',
    product: { ...baseProduct, ...(product || {}) },
    hazard: { ...baseHazard, ...(hazard || {}) },
    measures: [{ measure: 'Ban on the marketing of the product' }],
    legalBasis: [],
    status: 'open',
    match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
    provenance: { fetchedAt: '2026-12-08T00:00:00Z', feedUrl: 'https://example.org/feed' },
    ...rest,
  };
  return base;
}

const fixtures: RecallRecord[] = [
  rec({ publishedAt: '2026-12-08', hazard: { riskTypes: ['Injury'], danger: 'x' } }),
  rec({ publishedAt: '2026-12-08', hazard: { riskTypes: ['Injuries', 'Chemical hazard'], danger: 'x' } }),
  rec({
    publishedAt: '2026-12-09',
    source: 'us_cpsc',
    jurisdiction: 'US',
    notifyingCountry: 'United States',
    countryOfOrigin: "People's Republic of China",
    product: { barcode: '4547648405829', model: 'ZP4620', models: ['ZP4620'], brand: 'Peggy Sage', categorySource: 'Jewellery' },
    match: { key: 'model', value: 'ZP4620', confidence: 0.9, dossierId: 'zp4620', state: 'matched' },
  }),
  rec({
    publishedAt: '2026-11-30',
    source: 'kr_safetykorea',
    jurisdiction: 'KR',
    notifyingCountry: '대한민국 (제품안전정보센터)',
    countryOfOrigin: undefined,
    product: { name: '마사지건', brand: '(주)제스파', model: 'ZP4621 HMG-JE3000P', models: ['ZP4621', 'HMG-JE3000P'], categorySource: '명령에따른리콜' },
    hazard: { riskTypes: [], danger: 'x' },
  }),
  rec({ publishedAt: '2026-11-30', countryOfOrigin: 'China, Vietnam', product: { brand: 'Peggy Sage', categorySource: 'Cosmetics' } }),
  rec({ publishedAt: '2026-11-30', product: { brand: 'Peggy Sage', categorySource: 'Cosmetics' } }),
  rec({ publishedAt: '2026-12-01', countryOfOrigin: undefined, product: { brand: 'Other Co', categorySource: 'Machinery' } }),
];

console.log('== statistics ==');
const stats = computeRecallStats(fixtures);
checkEqual('counts every record', stats.total, fixtures.length);
checkEqual('sources in fixed order', stats.sources.map((row) => row.key), [
  'eu_safety_gate',
  'us_cpsc',
  'us_nhtsa',
  'ca_recalls',
  'uk_opss',
  'kr_safetykorea',
  'kr_car',
  'openfda',
]);
checkEqual('EU counts', stats.sources[0].count, 5);
checkEqual('a wired source with no records stays listed with 0', stats.sources.find((row) => row.key === 'openfda')?.count, 0);
checkEqual('Injury and Injuries are one hazard', stats.hazards.find((row) => row.key === 'injuries')?.count, 2);
checkEqual('Chemical hazard maps to chemical', stats.hazards.find((row) => row.key === 'chemical')?.count, 1);
checkEqual('a record without a hazard word is counted apart', stats.hazardsUnstated, 1);
checkEqual('Korean recall type is not a category', stats.recallTypes.map((row) => row.key), ['명령에따른리콜']);
checkEqual('categories are the cross-source product groups', stats.categories.find((row) => row.key === 'health')?.count, 2);
checkEqual('a product group row links to the filtered recall list', stats.categories.find((row) => row.key === 'kids')?.href, '/recall?group=kids');
checkEqual('a toy category counts under children', stats.categories.find((row) => row.key === 'kids')?.count, 2);
checkEqual('a Korean product name (마사지건) counts under appliances', stats.categories.find((row) => row.key === 'electronics')?.count, 1);
checkEqual('Korean notifying country normalizes to Korea', stats.countries.find((row) => row.key === 'korea')?.count, 1);
checkEqual('origin: the long spelling of China lands on the China row', stats.origins.find((row) => row.key === 'china')?.count, 1);
checkEqual('origin: several countries stay one bucket', stats.origins.find((row) => row.key === 'multiple')?.count, 1);
checkEqual('origin: missing value counted apart', stats.originsUnstated, 2);
checkEqual('brand with three alerts is counted', stats.brands.find((row) => row.key === 'peggy-sage')?.count, 3);
check('brand with three alerts links to its hub', Boolean(stats.brands.find((row) => row.key === 'peggy-sage')?.href));
check('brand with one alert has no hub link', !stats.brands.find((row) => row.key === 'acme')?.href);
checkEqual('last publication date', stats.publishedTo, '2026-12-09');
checkEqual('publication range starts at the oldest', stats.publishedFrom, '2026-11-30');
checkEqual('month series ends on the last month', stats.months[stats.months.length - 1].key, '2026-12');
checkEqual('month series has six buckets', stats.months.length, 6);
checkEqual('day series has fourteen buckets', stats.days.length, 14);
checkEqual('day series ends on the last publication day', stats.days[13].key, '2026-12-09');
checkEqual('the last day carries its own count', stats.days[13].count, 1);
checkEqual('the day before carries both alerts of that day', stats.days[12].count, 2);
checkEqual('identifiers: barcode present', stats.identifiers.barcodes, 1);
checkEqual('matched dossier counted', stats.matchedDossiers, 1);
checkEqual('agency portal urls are present', stats.agencies.filter((row) => row.url).length, 8);

console.log('== product check ==');
const gtinResult = runRecallCheck(fixtures, '4547648405829', 'ko');
checkEqual('a barcode is a match', gtinResult.state, 'match');
checkEqual('barcode hit points at the alert', gtinResult.hits[0]?.recallId, fixtures[2].recallId);
checkEqual('barcode hit reason', gtinResult.hits[0]?.reason, 'gtin');
check('barcode query is flagged', gtinResult.gtinQuery);
check('barcode hit path is a Korean alert path', Boolean(gtinResult.hits[0]?.path.match(/^\/recall\//)));
checkEqual('dataset size is stated', gtinResult.total, fixtures.length);
checkEqual('last publication is stated', gtinResult.latest, '2026-12-09');

const modelResult = runRecallCheck(fixtures, 'zp 4620', 'en');
checkEqual('a model number with a space still matches', modelResult.state, 'match');
check('model hit path is an English alert path', Boolean(modelResult.hits[0]?.path.startsWith('/en/recall/')));

const brandResult = runRecallCheck(fixtures, 'Peggy Sage', 'ko');
checkEqual('a brand alone is similar, not a match', brandResult.state, 'similar');
check('brand hits are ranked by score', (brandResult.hits[0]?.score || 0) >= (brandResult.hits[1]?.score || 0));
checkEqual('hits are capped at twelve', runRecallCheck(fixtures, 'AC', 'ko').hits.length <= 12, true);

const noneResult = runRecallCheck(fixtures, 'Bosch KGN39', 'ko');
checkEqual('an unknown value has no match', noneResult.state, 'none');
checkEqual('a no-match answer lists no hits', noneResult.hits.length, 0);
check('a no-match answer still states the dataset size', noneResult.total === fixtures.length && noneResult.latest === '2026-12-09');
checkEqual('every agency is listed with its count', noneResult.agencies.length, 8);
check('a barcode of the wrong length is not read as one', !looksLikeGtin('12345'));

console.log('== page metadata ==');
const STATS_ORIGIN = 'https://portal.82shops.com';
const koStats = statsPageMeta(stats, 'ko', STATS_ORIGIN);
const enStats = statsPageMeta(stats, 'en', STATS_ORIGIN);
const jaStats = statsPageMeta(stats, 'ja', STATS_ORIGIN);
checkEqual('Korean stats canonical', koStats.canonical, `${STATS_ORIGIN}/stats`);
checkEqual('English stats canonical', enStats.canonical, `${STATS_ORIGIN}/en/stats`);
check('Korean stats page is indexable', koStats.robots.startsWith('index'));
check('untranslated stats page is noindex', jaStats.robots.startsWith('noindex'));
check('hreflang only names ko and en', Object.keys(koStats.alternates).sort().join(',') === 'en,ko,xDefault', Object.keys(koStats.alternates).join(','));
check('the stats page carries a Dataset entity', koStats.jsonLd.some((node) => node['@type'] === 'Dataset'));
check('the body states the count', koStats.noscriptHtml.includes(`>${stats.total}<`));
check('the body links the check tool', koStats.noscriptHtml.includes(`${STATS_ORIGIN}/check`));
check('the body names a hazard', koStats.noscriptHtml.includes('부상'));

const noResult = checkPageMeta('ko', STATS_ORIGIN, null, stats.agencies);
const withResult = checkPageMeta('ko', STATS_ORIGIN, gtinResult, stats.agencies);
checkEqual('check canonical is the clean tool page', withResult.canonical, `${STATS_ORIGIN}/check`);
check('the tool page itself is indexable', noResult.robots.startsWith('index'));
check('a result page is noindex', withResult.robots.startsWith('noindex'));
check('a result page renders the answer', withResult.noscriptHtml.includes('일치하는 리콜이 있습니다'));
check('a result page renders the alert link', withResult.noscriptHtml.includes(gtinResult.hits[0].path));
check('the tool page lists every agency', noResult.noscriptHtml.includes('EU Safety Gate'));
check('the tool page renders a GET form for no-JS readers', noResult.noscriptHtml.includes('method="get"'));

console.log('== sitemap ==');
const sitemap = buildSitemap([], STATS_ORIGIN, { recallEntries: [] });
check('sitemap lists the Korean stats page', sitemap.includes('<loc>https://portal.82shops.com/stats</loc>'));
check('sitemap lists the English stats page', sitemap.includes('<loc>https://portal.82shops.com/en/stats</loc>'));
check('sitemap lists the Korean check page', sitemap.includes('<loc>https://portal.82shops.com/check</loc>'));
check('sitemap does not list an unwritten Japanese stats page', !sitemap.includes('/ja/stats'));

console.log('== contributor name repair ==');
checkEqual('the old AI OSINT name becomes the new one', repairedContributorName('82SHOPS AI OSINT (unreviewed)'), '82OPEN AI OSINT (unreviewed)');
checkEqual('an already-repaired name is left alone', repairedContributorName('82OPEN AI OSINT (unreviewed)'), null);
checkEqual('a person\'s own name is never rewritten', repairedContributorName('Phillip K'), null);
checkEqual('a missing value is skipped', repairedContributorName(undefined), null);
const stripped = repairedContributorName('82shops Desk');
check('another legacy label keeps its wording', stripped === '82OPEN Desk', String(stripped));

console.log('== copy ==');
const koKeys = Object.keys(P1_COPY.ko).sort().join(',');
const enKeys = Object.keys(P1_COPY.en).sort().join(',');
checkEqual('Korean and English copy define the same keys', koKeys, enKeys);
check('every Korean string is filled in', Object.entries(P1_COPY.ko).every(([, value]) => (typeof value === 'string' ? value.trim().length > 0 : true)));
check('every English string is filled in', Object.entries(P1_COPY.en).every(([, value]) => (typeof value === 'string' ? value.trim().length > 0 : true)));

console.log(`\nPASS=${pass} FAIL=${fail}`);
if (fail > 0) process.exit(1);
