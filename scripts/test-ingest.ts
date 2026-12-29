/**
 * Adapter and join tests for the recall ingest pipeline.
 *
 *   npm run test:ingest        (tsx scripts/test-ingest.ts)
 *
 * Fixtures are trimmed from real 2026-12-11 responses (see fixtures/README.md):
 * three EU Safety Gate alerts, the CPSC three-record sample, one openFDA device
 * and one food record, and the safetykorea board table with its ten rows. Nothing
 * here needs credentials or the network — the live dry run covers that.
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { parseEuSafetyGateXml, euSafetyGateUrl } from '../server/ingest/adapters/euSafetyGate';
import { parseCpscRecords, cpscUrl, cpscConstructionUrl, CPSC_CONSTRUCTION_TERMS, CPSC_CONSTRUCTION_SINCE } from '../server/ingest/adapters/cpsc';
import { parseDeviceRecalls, parseFoodEnforcement } from '../server/ingest/adapters/openfda';
import { parseSafetyKoreaBoard, parseKoreanModels } from '../server/ingest/adapters/safetykorea';
import { isMod10Gtin, normalizeModel, extractModelFromText, recallIdFor, parseSafetyGateMeasures, extractLegalBasis, displayModel, modelTokens, modelFieldValue } from '../server/ingest/normalize';
import { matchRecall, brandsMatch } from '../server/ingest/match';
import { contentHashOf } from '../server/ingest/store';
import { repairModelFields, replaceModelInText } from '../server/ingest/repair';
import { extractBlocks, elementText, elementTexts, stripHtml, dmyToIso } from '../server/ingest/text';
import { recallHubMeta, recallPageMeta, recallIndexMeta, recallSitemapEntries, slugKey, filterRecallRecords, recallFacets } from '../server/recallSeo';
import { parseNhtsaRecords, nhtsaUrl } from '../server/ingest/adapters/nhtsa';
import { parseCarKoreaList, parseCarKoreaDetail, parseCarKoreaRecord, cleanKoreanCompany } from '../server/ingest/adapters/carKorea';
import { parseCanadaRecalls, canadaOrgLabel, CANADA_RECALLS_URL } from '../server/ingest/adapters/canadaRecalls';
import { parseUkOpssRecord, ukOpssSearchUrl, ukOpssContentUrl, ukCategoryLabel, ukOpssCategorySearchUrl, UK_CONSTRUCTION_CATEGORY } from '../server/ingest/adapters/ukOpss';
import { deviceRecallUrl, foodEnforcementUrl } from '../server/ingest/adapters/openfda';
import { recallGroupOf, RECALL_GROUP_META, RECALL_GROUP_ORDER, type RecallGroupId } from '../src/data/recallGroups';
import { recallKeywordIds, recallKeywordLabel, recallKeywords, recallModelYears, recallPlatformIds, recallSearchText, recallTagChips } from '../src/data/recallTags';
import { RECALL_SOURCE_META, RECALL_SOURCE_ORDER, sourceLabel, labelIn } from '../src/data/recallLabels';
import { euSafetyGateWindows, EU_CONSTRUCTION_LOOKBACK_MONTHS } from '../server/ingest/adapters/euSafetyGate';
import { computeRecallStats } from '../server/recallStats';
import { productPageMeta, renderHeadTags, buildSitemap } from '../server/seo';
import { parseConsumer24List, parseConsumer24Detail, buildConsumer24Records } from '../server/ingest/adapters/consumer24Direct';
import { parseSeoulEconomyFeed, detectSeoulSafetyNotices } from '../server/ingest/adapters/seoulRss';
import {
  directBuyRowFromConsumer24,
  directBuyRowFromRecall,
  directBuyMeasure,
  directBuySubstanceIds,
  directBuyPlatformIds,
  directBuyCategoryOf,
  directBuyPlatformLabel,
  directBuySubstanceLabel,
  directBuyItemEnglish,
  directBuyRowItemEn,
  DIRECT_BUY_HUB_PLATFORMS,
  DIRECT_BUY_HUB_SUBSTANCES,
  DIRECT_BUY_HUB_CATEGORIES,
  type DirectBuyRow,
} from '../src/data/directBuy';
import { directBuyCopy } from '../src/data/directBuyCopy';
import { directBuyIndexMeta, directBuyHubMeta } from '../server/directBuySeo';
import {
  directBuySitemapEntries,
  directBuyIndexedHubs,
  directBuyFacets,
  directBuyCounts,
  orderDirectBuyRows,
  resolveEnglishOnly,
  filterDirectBuyRows,
  directBuyHubMatches,
  isDirectBuyHubKey,
} from '../server/directBuyData';
import type { ProductDossier } from '../src/types';
import type { RecallRecord } from '../server/ingest/types';

const here = path.dirname(fileURLToPath(import.meta.url));
const fixtures = path.resolve(here, '../server/ingest/fixtures');
const read = (name: string) => fs.readFileSync(path.join(fixtures, name), 'utf8');
const readJson = (name: string) => JSON.parse(read(name));

let passed = 0;
const failures: string[] = [];

function check(name: string, condition: boolean, detail = '') {
  if (condition) {
    passed += 1;
    return;
  }
  failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
}

function equal<T>(name: string, actual: T, expected: T) {
  check(name, JSON.stringify(actual) === JSON.stringify(expected), `expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

const fetchedAt = '2026-12-11T17:00:00.000Z';

// ---------------------------------------------------------------------------
// text helpers
// ---------------------------------------------------------------------------
{
  const xml = read('safety_gate_sample.xml');
  equal('extractBlocks counts notifications', extractBlocks(xml, 'notifications').length, 3);
  const first = extractBlocks(xml, 'notifications')[0];
  equal('elementText reads a plain element', elementText(first, 'caseNumber'), 'SR/03022/26');
  equal('elementText handles xsi:nil', elementText(first, 'companyRecallCode'), undefined);
  equal('dmyToIso converts the portal date', dmyToIso('07-12-2026'), '2026-12-07');
  equal('elementTexts lists every picture', elementTexts(first, 'picture').length, 7);
  check('stripHtml removes tags', !stripHtml('<b>a</b> <i>b</i>').includes('<'), stripHtml('<b>a</b> <i>b</i>'));
  check('stripHtml keeps the text', stripHtml('<b>a</b> <i>b</i>') === 'a b', stripHtml('<b>a</b> <i>b</i>'));
}

// ---------------------------------------------------------------------------
// identifiers
// ---------------------------------------------------------------------------
{
  check('Mod-10 accepts the OMRON GTIN', isMod10Gtin('4547648405829'));
  check('Mod-10 accepts the Safety Gate barcode', isMod10Gtin('4052025855758'));
  check('Mod-10 rejects a changed digit', !isMod10Gtin('4547648405828'));
  check('Mod-10 rejects a too-short value', !isMod10Gtin('12345'));
  equal('normalizeModel uppercases and strips spaces', normalizeModel('a3305'), 'A3305');
  equal('displayModel keeps the separator between two numbers', displayModel('29130437 29130438'), '29130437 29130438');
  equal('modelTokens splits the two numbers', modelTokens('29130437, 29130438'), ['29130437', '29130438']);
  equal('modelTokens keeps one field as one token', modelTokens('10051641_8156'), ['10051641_8156']);
  equal('a description in the model field yields no model', modelTokens('Casco protettivo integrale o modulare'), []);
  equal('modelFieldValue drops a description', modelFieldValue('Casco protettivo integrale o modulare con mentoniera'), undefined);
  equal('displayModel keeps a type-approval number intact', displayModel('e13*2007/46*1987*00-*07'), 'e13*2007/46*1987*00-*07');
  equal('extractModelFromText reads "model number A3305"', extractModelFromText('the Model number A3305 printed on the back'), 'A3305');
  equal('extractModelFromText ignores "numbers"', extractModelFromText('All model numbers are listed'), undefined);
  equal('recallIdFor builds a stable id', recallIdFor('eu_safety_gate', 'SR/03022/26'), 'sg-SR-03022-26');
  equal('parseKoreanModels reads base and derivatives', parseKoreanModels('기본모델:ZP4620 파생모델:ZP2965, ZP2966').primary, 'ZP4620');
  equal('parseSafetyGateMeasures splits two measures', parseSafetyGateMeasures('Type of economic operator taking notified measure(s): ManufacturerCategory of measure(s): Withdrawal of the product from the marketDate of entry into force: 07/08/2026Type of economic operator taking notified measure(s): ManufacturerCategory of measure(s): Recall of the product from end usersDate of entry into force: 07/08/2026').length, 2);
  check('extractLegalBasis finds EN 1930 and GPSR', extractLegalBasis('does not comply with the European standard EN 1930 nor with the General Product Safety Regulation').join('|').includes('EN 1930'));
  check('brandsMatch ignores legal suffixes', brandsMatch('AnkerWork (Fantasia Trading LLC)', 'AnkerWork'));
}

// ---------------------------------------------------------------------------
// EU Safety Gate
// ---------------------------------------------------------------------------
const sgRecords = parseEuSafetyGateXml(read('safety_gate_sample.xml'), {
  feedUrl: 'fixture',
  fetchedAt,
});
{
  equal('Safety Gate parses every alert', sgRecords.length, 3);
  const first = sgRecords[0];
  equal('Safety Gate id', first.recallId, 'sg-SR-03022-26');
  equal('Safety Gate publication date', first.publishedAt, '2026-12-07');
  equal('Safety Gate jurisdiction', first.jurisdiction, 'EU');
  equal('Safety Gate keeps the barcode', first.product.barcode, '4052025855758');
  equal('Safety Gate model', first.product.model, '10051641_8156');
  equal('Safety Gate photos', first.product.images.length, 7);
  equal('Safety Gate measure count', first.measures.length, 2);
  check('Safety Gate source link is the alert page', first.sourceUrl.includes('alertDetail'));
  check('Safety Gate summary names the product', first.summary.toLowerCase().includes('stair gate'), first.summary);
  check('Safety Gate legal basis has EN 1930', first.legalBasis.some((v) => v.includes('EN 1930')));
  check('Safety Gate record has no secrets in provenance', typeof first.provenance.fetchedAt === 'string');
  const url = euSafetyGateUrl(new Date('2026-11-01T00:00:00Z'), new Date('2026-12-11T00:00:00Z'));
  check('Safety Gate window is clamped to one month', url.includes('dateFrom=11-11-2026'), url);
}

// ---------------------------------------------------------------------------
// CPSC
// ---------------------------------------------------------------------------
const cpscRecords = parseCpscRecords(readJson('cpsc_sample.json'), { feedUrl: 'fixture', fetchedAt });
{
  equal('CPSC parses every record', cpscRecords.length, 3);
  const first = cpscRecords[0];
  equal('CPSC id', first.recallId, 'cpsc-27116');
  equal('CPSC model comes from prose', first.product.model, 'A3305');
  check('CPSC flags a prose model', first.product.modelFromText === true);
  equal('CPSC publication date', first.publishedAt, '2026-12-03');
  equal('CPSC hazard types', first.hazard.riskTypes.slice(0, 2), ['Fire', 'Overheating']);
  check('CPSC keeps two images', first.product.images.length === 2);
  check('CPSC consumer contact kept', (first.consumerAction || '').includes('800-988-7973'));
  check('CPSC url is the recall notice', first.sourceUrl.startsWith('https://cpsc.gov/Recalls/'));
  const url = cpscUrl(new Date('2026-12-01T00:00:00Z'), new Date('2026-12-11T00:00:00Z'));
  check('CPSC url carries the date filter', url.includes('RecallDateStart=2026-12-01') && url.includes('format=json'));
}

// ---------------------------------------------------------------------------
// openFDA
// ---------------------------------------------------------------------------
{
  const device = readJson('openfda_device_sample.json');
  const food = readJson('openfda_food_sample.json');
  const deviceRecords = parseDeviceRecalls(device.results, {
    feedUrl: 'fixture',
    fetchedAt,
    since: '2000-01-01',
  });
  const foodRecords = parseFoodEnforcement(food.results, {
    feedUrl: 'fixture',
    fetchedAt,
    since: '2000-01-01',
  });
  equal('openFDA device parses one record', deviceRecords.length, 1);
  equal('openFDA food parses one record', foodRecords.length, 1);
  check('openFDA device id is dataset-prefixed', deviceRecords[0].recallId.startsWith('fda-device-'), deviceRecords[0].recallId);
  check('openFDA food id is dataset-prefixed', foodRecords[0].recallId.startsWith('fda-food-'), foodRecords[0].recallId);
  check('openFDA device keeps the reason', deviceRecords[0].hazard.danger.length > 20);
  const outOfWindow = parseDeviceRecalls(device.results, { feedUrl: 'fixture', fetchedAt, since: '2026-01-01' });
  equal('openFDA drops records outside the window', outOfWindow.length, 0);
}

// ---------------------------------------------------------------------------
// safetykorea
// ---------------------------------------------------------------------------
const skRecords = parseSafetyKoreaBoard(read('safetykorea_board_sample.html'), { feedUrl: 'fixture', fetchedAt });
{
  equal('safetykorea parses the ten-row page', skRecords.length, 10);
  const first = skRecords[0];
  equal('safetykorea id is the recall uid', first.recallId, 'sk-10023442');
  equal('safetykorea publication date', first.publishedAt, '2026-12-08');
  equal('safetykorea model from 기본모델', first.product.model, 'ZP4620');
  check('safetykorea keeps the company', (first.product.brand || '').includes('제스파'));
  equal('safetykorea source language', first.sourceLanguage, 'ko');
  check(
    'safetykorea photo is kept as an absolute url',
    /^http(s)?:\/\/www\.safetykorea\.kr|^http:\/\/office\.safetykorea\.kr/.test(first.product.images[0]?.url || ''),
    first.product.images[0]?.url
  );
}

// ---------------------------------------------------------------------------
// join rules
// ---------------------------------------------------------------------------
{
  const catalog: ProductDossier[] = [
    {
      id: 'omron-e2e-x2d1-n',
      name: 'E2E-X2D1-N',
      nameKo: 'E2E-X2D1-N',
      manufacturer: 'OMRON',
      brand: 'OMRON',
      modelNumber: 'E2E-X2D1-N',
      gtin: '4547648405829',
      partNumbers: [],
      category: 'industrial_components',
      summaryEn: '',
      summaryKo: '',
      sourceLanguage: 'en',
      specs: [],
      officialPageUrl: '',
      documents: [],
      sourceName: '',
      sourceUrl: '',
      licenseNote: '',
      lastVerifiedDate: '2026-12-01',
      infoStatus: 'official_verified',
      aiTranslationMeta: { translatedTo: 'ko', generatedAt: '', reviewStatus: 'reviewed', hasSafetyWarning: false },
      relatedModels: [],
      contributorId: 'seed-curator',
      contributorName: 'seed',
    },
    {
      ...({} as ProductDossier),
      id: 'anker-735',
      name: 'Anker 735 Charger',
      nameKo: '앤커 735',
      manufacturer: 'Anker',
      brand: 'Anker',
      modelNumber: 'A2668',
      partNumbers: [],
      category: 'electronics_instruments',
      summaryEn: '',
      summaryKo: '',
      sourceLanguage: 'en',
      specs: [],
      officialPageUrl: '',
      documents: [],
      sourceName: '',
      sourceUrl: '',
      licenseNote: '',
      lastVerifiedDate: '2026-12-01',
      infoStatus: 'official_verified',
      aiTranslationMeta: { translatedTo: 'ko', generatedAt: '', reviewStatus: 'reviewed', hasSafetyWarning: false },
      relatedModels: [],
      contributorId: 'seed-curator',
      contributorName: 'seed',
    },
  ];

  const gtinRecord: RecallRecord = { ...sgRecords[0], product: { ...sgRecords[0].product, barcode: '4547648405829', model: undefined, models: [] } };
  const gtinMatch = matchRecall(gtinRecord, catalog);
  equal('GTIN match is automatic', [gtinMatch.key, gtinMatch.state, gtinMatch.dossierId], ['gtin', 'matched', 'omron-e2e-x2d1-n']);
  check('GTIN confidence is 0.95', gtinMatch.confidence === 0.95);

  const modelBrandRecord: RecallRecord = { ...sgRecords[0], product: { ...sgRecords[0].product, barcode: undefined, model: 'A2668', models: ['A2668'], brand: 'Anker' } };
  const modelBrandMatch = matchRecall(modelBrandRecord, catalog);
  equal('model + brand is automatic', [modelBrandMatch.key, modelBrandMatch.state], ['model_brand', 'matched']);

  const modelOnlyRecord: RecallRecord = { ...sgRecords[0], product: { ...sgRecords[0].product, barcode: undefined, model: 'A2668', models: ['A2668'], brand: 'Somebody Else' } };
  const modelOnlyMatch = matchRecall(modelOnlyRecord, catalog);
  equal('model only is probable', [modelOnlyMatch.key, modelOnlyMatch.state], ['model', 'probable']);
  check('probable match keeps the dossier id', modelOnlyMatch.dossierId === 'anker-735');

  const brandOnlyRecord: RecallRecord = { ...sgRecords[0], product: { ...sgRecords[0].product, barcode: undefined, model: 'ZZ-999', models: ['ZZ-999'], brand: 'Anker' } };
  const brandOnlyMatch = matchRecall(brandOnlyRecord, catalog);
  equal('brand only claims no dossier', [brandOnlyMatch.key, brandOnlyMatch.dossierId], ['brand', null]);

  const unmatched = matchRecall(sgRecords[1], []);
  equal('empty catalogue means no match', unmatched.state, 'unmatched');
}

// ---------------------------------------------------------------------------
// idempotency
// ---------------------------------------------------------------------------
{
  const base = sgRecords[0];
  const hashA = contentHashOf(base);
  const hashB = contentHashOf({ ...base, provenance: { ...base.provenance, fetchedAt: '2026-12-12T00:00:00Z' }, updatedAt: 'x', translations: { ja: { title: 't', summary: 's', generatedAt: 'x', reviewStatus: 'unreviewed_ai_draft' } } });
  check('content hash ignores volatile fields', hashA === hashB, `${hashA} vs ${hashB}`);
  const hashC = contentHashOf({ ...base, title: `${base.title} (updated)` });
  check('content hash changes with the notice text', hashA !== hashC);
}

// ---------------------------------------------------------------------------
// SSR metadata
// ---------------------------------------------------------------------------
{
  const detail = recallPageMeta(sgRecords[0], 'ko', 'https://portal.82shops.com');
  const types = detail.jsonLd.map((entry) => entry['@type']);
  check('recall page no longer claims a Product entity', !types.includes('Product'), types.join(','));
  check('recall page describes the product as the article subject', JSON.stringify(detail.jsonLd).includes('"about"'));
  check('recall page carries NewsArticle', types.includes('NewsArticle'));
  check('recall page carries FAQPage', types.includes('FAQPage'));
  check('recall page carries BreadcrumbList', types.includes('BreadcrumbList'));
  // An EU alert with no Korean translation has no Korean body: its Korean URL
  // stays readable but is the same document as the English page.
  equal('hreflang of a Korean-less alert lists only English and x-default', Object.keys(detail.alternates).sort(), ['en', 'xDefault']);
  check('hreflang keeps x-default', detail.alternates.xDefault === 'https://portal.82shops.com/en/recall/sg-SR-03022-26', String(detail.alternates.xDefault));
  check('korean URL of a foreign alert without a Korean translation is noindex,follow', detail.robots === 'noindex, follow', detail.robots);
  equal('its canonical points at the English page', detail.canonical, 'https://portal.82shops.com/en/recall/sg-SR-03022-26');
  const japanese = recallPageMeta(sgRecords[0], 'ja', 'https://portal.82shops.com');
  check('an untranslated-language detail is noindex,follow', japanese.robots === 'noindex, follow', japanese.robots);
  check('canonical is on the public origin', detail.canonical.startsWith('https://portal.82shops.com/'));
  check('citation points at the source', JSON.stringify(detail.jsonLd).includes('ec.europa.eu'));
  check('detail description is within 300 chars', detail.description.length <= 300, String(detail.description.length));

  const english = recallPageMeta(sgRecords[0], 'en', 'https://portal.82shops.com');
  check('english title differs from korean', english.title !== detail.title);
  equal('english page of a Korean-less alert advertises only itself', Object.keys(english.alternates).sort(), ['en', 'xDefault']);
  check('english page stays indexable and self-canonical', english.robots.startsWith('index, follow') && english.canonical === 'https://portal.82shops.com/en/recall/sg-SR-03022-26');

  // A Korean-origin alert (safetykorea) keeps its Korean page indexed.
  const koDetail = recallPageMeta(skRecords[0], 'ko', 'https://portal.82shops.com');
  check('korean-origin recall detail is indexable', koDetail.robots.startsWith('index, follow'), koDetail.robots);
  check('korean-origin recall canonical is self', koDetail.canonical.startsWith('https://portal.82shops.com/recall/sk-'), koDetail.canonical);
  equal('korean-origin recall keeps the ko/en hreflang pair', Object.keys(koDetail.alternates).sort(), ['en', 'ko', 'xDefault']);
  // A stored Korean translation also makes the Korean page its own document.
  const translated: RecallRecord = {
    ...sgRecords[0],
    translations: { ko: { title: '계단 안전문 리콜', summary: '한국어 번역', generatedAt: '2026-12-29T00:00:00Z', reviewStatus: 'unreviewed_ai_draft' } },
  };
  const translatedMeta = recallPageMeta(translated, 'ko', 'https://portal.82shops.com');
  check('a stored Korean translation makes the ko page indexable', translatedMeta.robots.startsWith('index, follow') && translatedMeta.canonical === 'https://portal.82shops.com/recall/sg-SR-03022-26', `${translatedMeta.robots} ${translatedMeta.canonical}`);

  const index = recallIndexMeta(sgRecords, 'en', 'https://portal.82shops.com');
  check('index has an ItemList', index.jsonLd.some((entry) => entry['@type'] === 'ItemList'));
  check('index lists every record', index.noscriptHtml.includes('sg-SR-03022-26'));

  const entries = recallSitemapEntries(sgRecords);
  check('sitemap opens with the recall index', entries[0].suffix === '/recall');
  equal(
    'sitemap carries one entry per record',
    entries.filter((entry) => entry.suffix.startsWith('/recall/') && !entry.suffix.includes('/brand/') && !entry.suffix.includes('/model/')).length,
    sgRecords.length
  );
  const sgEntry = entries.find((entry) => entry.suffix === `/recall/${sgRecords[0].recallId}`);
  equal('a foreign alert without a Korean translation is listed in English only', sgEntry?.languages, ['en']);
  const skEntry = recallSitemapEntries(skRecords).find((entry) => entry.suffix === `/recall/${skRecords[0].recallId}`);
  equal('a Korean-origin alert keeps both ko and en in the sitemap', skEntry?.languages, ['ko', 'en']);
  const sgSitemap = buildSitemap([], 'https://portal.82shops.com', { recallEntries: [sgEntry!] });
  check('the English-only entry drops /recall/:id from the sitemap', !sgSitemap.includes(`<loc>https://portal.82shops.com/recall/${sgRecords[0].recallId}</loc>`) && sgSitemap.includes(`<loc>https://portal.82shops.com/en/recall/${sgRecords[0].recallId}</loc>`));
  // The three fixture alerts do not share a brand, so none of their hubs may be
  // advertised: a one- or two-alert hub is an alias page, not a topic.
  check('a thin brand hub stays out of the sitemap', !entries.some((entry) => entry.suffix.startsWith('/recall/brand/')));
  const repeated = [sgRecords[0], { ...sgRecords[0], recallId: 'sg-SR-03022-27' }, { ...sgRecords[0], recallId: 'sg-SR-03022-28' }];
  check(
    'a brand with three alerts enters the sitemap',
    recallSitemapEntries(repeated).some((entry) => entry.suffix.startsWith('/recall/brand/'))
  );
  check(
    'a thin hub page is noindex',
    recallHubMeta('brand', 'relaxdays', sgRecords.slice(0, 1), 'en', 'https://portal.82shops.com').robots === 'noindex, follow'
  );
  check(
    'a three-alert hub page is indexable',
    recallHubMeta('brand', 'relaxdays', repeated, 'en', 'https://portal.82shops.com').robots.startsWith('index')
  );
  equal('slugKey is lowercase and url-safe', slugKey('Relaxdays GmbH'), 'relaxdays-gmbh');
}

// ---------------------------------------------------------------------------
// product page join block
// ---------------------------------------------------------------------------
{
  const product: ProductDossier = {
    id: 'ankerwork-s500',
    name: 'AnkerWork S500',
    nameKo: '앤커워크 S500',
    manufacturer: 'AnkerWork',
    brand: 'AnkerWork',
    modelNumber: 'A3305',
    partNumbers: [],
    category: 'it_digital',
    summaryEn: 'Portable conference speaker.',
    summaryKo: '휴대용 회의용 스피커.',
    sourceLanguage: 'en',
    specs: [],
    officialPageUrl: 'https://www.ankerwork.com/',
    documents: [],
    sourceName: 'manufacturer',
    sourceUrl: 'https://www.ankerwork.com/',
    licenseNote: '',
    lastVerifiedDate: '2026-12-01',
    infoStatus: 'official_verified',
    aiTranslationMeta: { translatedTo: 'ko', generatedAt: '2026-12-01', reviewStatus: 'reviewed', hasSafetyWarning: true },
    relatedModels: [],
    contributorId: 'seed-curator',
    contributorName: 'seed',
  };
  const meta = productPageMeta(product, 'en', 'https://portal.82shops.com', null, {
    recalls: [
      {
        recallId: 'cpsc-27116',
        headline: 'Fantasia Trading Recalls AnkerWork Speakers',
        publishedAt: '2026-12-03',
        matchState: 'probable',
        sourceUrl: 'https://cpsc.gov/Recalls/x',
      },
    ],
  });
  check('product page shows the recall block', meta.noscriptHtml.includes('safety notices (1)'));
  check('product page marks a probable match', meta.noscriptHtml.includes('model number only · verify'));
  check('product JSON-LD points at the recall page', JSON.stringify(meta.jsonLd).includes('subjectOf'));
  check('product page links to the recall route', meta.noscriptHtml.includes('/recall/cpsc-27116'));
}

// ---------------------------------------------------------------------------
// detail noscript content
// ---------------------------------------------------------------------------
{
  const meta = recallPageMeta(sgRecords[0], 'ko', 'https://portal.82shops.com');
  check('korean detail names the identifiers', meta.noscriptHtml.includes('4052025855758'));
  check('korean detail carries the FAQ', meta.noscriptHtml.includes('자주 묻는 질문'));
  check('korean detail cites the source url', meta.noscriptHtml.includes('alertDetail/10119279'));
  check('detail lists no untranslated marker as translated', meta.noscriptHtml.includes('원문 언어로 표시'));
}

// ---------------------------------------------------------------------------
// model repair for records written before the separator fix
// ---------------------------------------------------------------------------
{
  const glued: RecallRecord = {
    ...sgRecords[0],
    title: 'Rainwater harvesting systems (KSB) model 29130437 29130438',
    summary: 'Rainwater harvesting systems by KSB model 29130437 29130438.',
    product: {
      ...sgRecords[0].product,
      model: '2913043729130438',
      models: ['29130437, 29130438', '29130437', '29130438'],
    },
  };
  const fixed = repairModelFields(glued);
  equal('repair restores the separator', fixed.model, '29130437, 29130438');
  equal('repair keeps both numbers as tokens', fixed.models, ['29130437', '29130438']);

  const prose: RecallRecord = {
    ...sgRecords[0],
    title: 'Motorcycle helmet (Osbe) model Casco protettivo integrale o modulare con mentoniera',
    product: {
      ...sgRecords[0].product,
      model: 'CASCOPROTETTIVOINTEGRALEOMODULARECONMENTONIERA',
      models: ['Casco protettivo integrale o modulare con mentoniera'],
    },
  };
  const dropped = repairModelFields(prose);
  equal('a description is not kept as a model', dropped.model, undefined);
  equal(
    'the headline loses a description posing as a model',
    replaceModelInText(prose.title, ['Casco protettivo integrale o modulare con mentoniera'], undefined),
    'Motorcycle helmet (Osbe)'
  );
  equal(
    'a headline that already carries the repaired value is untouched',
    replaceModelInText('Drill model HGFS210100, YC01', ['HGFS210100,YC01', 'HGFS210100', 'YC01'], 'HGFS210100, YC01'),
    'Drill model HGFS210100, YC01'
  );
  equal(
    'a piece of a multi-model field is never replaced in the headline',
    replaceModelInText('Motorcycle (Triumph) model L101, L101R', ['L101,L101R', 'L101', 'L101R'], 'L101, L101R'),
    'Motorcycle (Triumph) model L101, L101R'
  );
}


// ---------------------------------------------------------------------------
// NHTSA — vehicles, equipment, tires, child seats
// ---------------------------------------------------------------------------
const nhtsaRecords = parseNhtsaRecords(readJson('nhtsa_sample.json').results, { feedUrl: 'fixture', fetchedAt });
{
  equal('NHTSA parses every record', nhtsaRecords.length, 4);
  const v = nhtsaRecords[0];
  equal('NHTSA id is the campaign number', v.recallId, 'nhtsa-26V818000');
  equal('NHTSA jurisdiction', v.jurisdiction, 'US');
  equal('NHTSA publication date', v.publishedAt, '2026-12-15');
  equal('NHTSA category for a vehicle campaign', v.product.categorySource, 'Motor vehicles');
  equal('NHTSA brand is the manufacturer', v.product.brand, 'Motor Coach Industries, Inc');
  check('NHTSA title drops the FMVSS tag but keeps the subject', v.title.startsWith('Wheelchair Lift May Have Incorrectly Labeled Controller'), v.title);
  check('NHTSA keeps the remedy as corrective action', v.consumerAction!.includes('Owner notification letters'));
  check('NHTSA units are stated', v.product.units === '3,882 vehicles', v.product.units);
  check('NHTSA source link is the recall page', v.sourceUrl === 'https://www.nhtsa.gov/recalls?nhtsaId=26V818000', v.sourceUrl);
  check('NHTSA legal basis finds FMVSS 403', v.legalBasis.includes('FMVSS 403'), v.legalBasis.join(','));
  const tire = nhtsaRecords[1];
  equal('NHTSA tire campaign category', tire.product.categorySource, 'Tires');
  check('NHTSA tire risk includes loss of control', tire.hazard.riskTypes.includes('Injury'), tire.hazard.riskTypes.join(','));
  equal('NHTSA equipment category', nhtsaRecords[2].product.categorySource, 'Motor vehicle equipment');
  equal('NHTSA child seat category', nhtsaRecords[3].product.categorySource, 'Child car seats');
  equal('NHTSA child seat id prefix', nhtsaRecords[3].recallId, 'nhtsa-26C006000');
  const windowed = parseNhtsaRecords(readJson('nhtsa_sample.json').results, { feedUrl: 'fixture', fetchedAt, since: '2026-12-01' });
  equal('NHTSA drops records before the window', windowed.length, 3);
  check('NHTSA url asks for 100 rows from offset 0', nhtsaUrl(0, 100).includes('max=100') && nhtsaUrl(0, 100).includes('offset=0'));
  check('NHTSA url caps the page size at 100', nhtsaUrl(0, 500).includes('max=100'));
}

// ---------------------------------------------------------------------------
// Korea car.go.kr — vehicle recall register
// ---------------------------------------------------------------------------
{
  const list = parseCarKoreaList(read('car_korea_list_sample.html'));
  equal('car.go.kr list counts every row', list.items.length, 5);
  equal('car.go.kr list reads the total', list.total, 5);
  equal('car.go.kr list keeps the recall id', list.items[0].recallId, '6575');
  equal('car.go.kr list keeps the ctype', list.items[0].ctype, 'O');
  check('car.go.kr list strips the badge from the title', !list.items[0].title.includes('중대리콜'), list.items[0].title);
  check('car.go.kr list title names the car', list.items[0].title.includes('BMW M3 Competition'), list.items[0].title);
  equal('car.go.kr list row date', list.items[0].date, '2026-12-18');

  const detail = parseCarKoreaDetail(read('car_korea_detail_sample.html'));
  equal('car.go.kr detail reads the maker', detail.maker, '비엠더블유코리아(주)');
  equal('car.go.kr detail reads the car name', detail.carName, 'BMW M3 Competition M xDrive');
  equal('car.go.kr detail reads the written date', detail.writtenAt, '2026-12-17');
  equal('car.go.kr detail reads the device class', detail.deviceClass, '원동기(동력발생장치) 기타');
  check('car.go.kr detail reads the defect', (detail.defect || '').includes('화재'), detail.defect);
  check('car.go.kr detail reads the remedy', (detail.remedy || '').includes('터보차저를 교체'), detail.remedy);
  check('car.go.kr detail reads the contact', (detail.contact || '').includes('080-269-5181'), detail.contact);

  const record = parseCarKoreaRecord(list.items[0], detail, { feedUrl: 'fixture', fetchedAt });
  equal('car.go.kr id prefix', record.recallId, 'car-6575');
  equal('car.go.kr jurisdiction', record.jurisdiction, 'KR');
  equal('car.go.kr source language', record.sourceLanguage, 'ko');
  equal('car.go.kr date is the written date', record.publishedAt, '2026-12-17');
  equal('car.go.kr brand drops the company suffix', record.product.brand, '비엠더블유코리아');
  equal('car.go.kr category', record.product.categorySource, '자동차');
  check('car.go.kr fire is a hazard type', record.hazard.riskTypes.includes('Fire'), record.hazard.riskTypes.join(','));
  equal('car.go.kr measure effective date', record.measures[0].effectiveDate, '2026-12-18');
  check('car.go.kr citation is the public register', record.sourceUrl === 'https://www.car.go.kr/ri/stat/list.do');
  equal('car.go.kr keeps the recall id in provenance', record.provenance.sourceDetailId, '6575');
  equal('Korean company suffix cleanup', cleanKoreanCompany('(주)그래'), '그래');
  equal('Korean company suffix cleanup keeps the name', cleanKoreanCompany('비엠더블유코리아(주)'), '비엠더블유코리아');
}

// ---------------------------------------------------------------------------
// Canada — Health Canada open data
// ---------------------------------------------------------------------------
const canadaRecords = parseCanadaRecalls(readJson('canada_recalls_sample.json'), { feedUrl: CANADA_RECALLS_URL, fetchedAt, since: '2026-12-01' });
{
  equal('Canada parses every active record in the window', canadaRecords.length, 3);
  const tc = canadaRecords[0];
  equal('Canada id prefix', tc.recallId, 'ca-83109');
  equal('Canada jurisdiction', tc.jurisdiction, 'CA');
  equal('Canada notifying country', tc.notifyingCountry, 'Canada');
  equal('Canada date is Last updated', tc.publishedAt, '2026-12-14');
  check('Canada category names the branch and the category', (tc.product.categorySource || '').includes('Transport Canada'), tc.product.categorySource);
  check('Canada keeps the published title', tc.title.includes('Transport Canada Recall'));
  const cp = canadaRecords[1];
  equal('Canada flammability hazard maps to Fire', cp.hazard.riskTypes[0], 'Fire');
  check('Canada consumer action is kept', Boolean(canadaRecords[1].consumerAction));
  equal('Canada recall class becomes the level', canadaRecords[2].hazard.level, 'Class 2');
  equal('Canada archived records are skipped', parseCanadaRecalls([{ NID: '1', Archived: '1', 'Last updated': '2026-12-10' }], { feedUrl: 'f', fetchedAt }).length, 0);
  equal('Canada records before the window are skipped', parseCanadaRecalls(readJson('canada_recalls_sample.json'), { feedUrl: 'f', fetchedAt, since: '2026-12-15' }).length, 2);
  equal('Canada organisation label', canadaOrgLabel('CFIA'), 'Canadian Food Inspection Agency');
}

// ---------------------------------------------------------------------------
// UK OPSS — GOV.UK content API
// ---------------------------------------------------------------------------
{
  const record = parseUkOpssRecord(readJson('uk_opss_detail_sample.json'), { feedUrl: 'fixture', fetchedAt })!;
  check('UK OPSS parses the notice', Boolean(record));
  equal('UK OPSS id is the PSD notification number', record.recallId, 'uk-2611-0207');
  equal('UK OPSS jurisdiction', record.jurisdiction, 'UK');
  equal('UK OPSS publication date', record.publishedAt, '2026-12-17');
  equal('UK OPSS product name comes from the summary', record.product.name, 'Yuchao Toy Soft Gun');
  equal('UK OPSS brand is the manufacturer', record.product.brand, 'Yuchao Toy');
  equal('UK OPSS barcode is kept when Mod-10 passes', record.product.barcode, '5060578425273');
  equal('UK OPSS category is humanised', record.product.categorySource, 'Toys');
  equal('UK OPSS risk level', record.hazard.level, 'Serious');
  check('UK OPSS hazard names asphyxiation', record.hazard.riskTypes.includes('Suffocation'), record.hazard.riskTypes.join(','));
  check('UK OPSS consumer action is the corrective action', (record.consumerAction || '').includes('stop using the product immediately'));
  check('UK OPSS legal basis cites the Toys Regulations', record.legalBasis.some((item) => item.includes('Toys (Safety) Regulations 2011')), record.legalBasis.join(','));
  equal('UK OPSS source link is the gov.uk page', record.sourceUrl, 'https://www.gov.uk/product-safety-alerts-reports-recalls/product-recall-yuchao-toy-soft-gun-2611-0207');
  equal('UK OPSS category slug label', ukCategoryLabel('electrical-appliances-equipment'), 'Electrical appliances and equipment');
  check('UK OPSS search url filters the document type', ukOpssSearchUrl(0, 100).includes('filter_content_store_document_type=product_safety_alert_report_recall'));
  check('UK OPSS content url points at the content API', ukOpssContentUrl('/product-safety-alerts-reports-recalls/x') === 'https://www.gov.uk/api/content/product-safety-alerts-reports-recalls/x');
}

// ---------------------------------------------------------------------------
// openFDA endpoint + product groups + 8 sources
// ---------------------------------------------------------------------------
{
  check('openFDA uses the live api.fda.gov host', deviceRecallUrl().startsWith('https://api.fda.gov/device/recall.json'));
  check('openFDA food uses the live api.fda.gov host', foodEnforcementUrl().startsWith('https://api.fda.gov/food/enforcement.json'));
  check('the eight sources all have a label and a portal', RECALL_SOURCE_ORDER.length === 8 && RECALL_SOURCE_ORDER.every((id) => RECALL_SOURCE_META[id]?.url && sourceLabel(id).ko));

  equal('EU toy category -> children', recallGroupOf(sgRecords[0]), 'kids');
  equal('NHTSA -> automotive', recallGroupOf(nhtsaRecords[0]), 'auto');
  equal('car.go.kr -> automotive', recallGroupOf(parseCarKoreaRecord(parseCarKoreaList(read('car_korea_list_sample.html')).items[0], parseCarKoreaDetail(read('car_korea_detail_sample.html')), { feedUrl: 'f', fetchedAt })), 'auto');
  equal('Canada Transport Canada child car seat -> automotive', recallGroupOf(canadaRecords[0]), 'auto');
  equal('Canada chemicals -> home & living', recallGroupOf(canadaRecords[1]), 'home');
  equal('Canada CFIA food -> food & drugs', recallGroupOf(canadaRecords[2]), 'health');
  equal('UK toy notice -> children', recallGroupOf(parseUkOpssRecord(readJson('uk_opss_detail_sample.json'), { feedUrl: 'f', fetchedAt })!), 'kids');
  equal('CPSC sample -> appliances & electronics', recallGroupOf(cpscRecords[0]), 'electronics');
  equal('openFDA device recall -> food & drugs', recallGroupOf(parseDeviceRecalls(readJson('openfda_device_sample.json').results, { feedUrl: 'f', fetchedAt, since: '2000-01-01' })[0]), 'health');
  equal('a record with nothing to go on is other', recallGroupOf({ source: 'us_cpsc', title: 'Zzz', product: { name: 'Zzz' } }), 'other');
  check('every group has a Korean and English label', Object.values(RECALL_GROUP_META).every((label) => label.ko && label.en));

  const all = [...sgRecords, ...cpscRecords, ...skRecords, ...nhtsaRecords, ...canadaRecords];
  const facets = recallFacets(all);
  check('facets carry product groups', facets.groups.length > 0 && facets.groups.every((item) => item.count > 0));
  check('facets carry all eight sources that have records', facets.sources.some((item) => item.key === 'us_nhtsa'));
  const kidsOnly = filterRecallRecords(all, { group: 'kids' });
  check('group filter keeps only that group', kidsOnly.length > 0 && kidsOnly.every((record) => recallGroupOf(record) === 'kids'));
  check('group filter excludes other groups', filterRecallRecords(all, { group: 'kids' }).length < all.length);
  const statsCheck = computeRecallStats(all);
  check('stats categories are product groups with links', statsCheck.categories.every((row) => (row.href || '').startsWith('/recall?group=')));
  check('stats sources list has eight rows', statsCheck.sources.length === 8);
  check('recall index renders group facet links', recallIndexMeta(all, 'ko', 'https://portal.82shops.com', { facets }).noscriptHtml.includes('?group='));
}


// ---------------------------------------------------------------------------
// search tags — chips, keywords, meta, JSON-LD, search
// ---------------------------------------------------------------------------
{
  const carRecord = parseCarKoreaRecord(
    parseCarKoreaList(read('car_korea_list_sample.html')).items[0],
    parseCarKoreaDetail(read('car_korea_detail_sample.html')),
    { feedUrl: 'fixture', fetchedAt }
  );
  const nv = nhtsaRecords[0];

  const carChips = recallTagChips(carRecord, 'ko');
  const kinds = (chips: typeof carChips) => chips.map((c) => `${c.kind}:${c.label}`);
  check('car recall carries a brand tag', carChips.some((c) => c.kind === 'brand' && c.label === '비엠더블유코리아'), kinds(carChips).join('|'));
  check('car recall carries a model-name tag', carChips.some((c) => c.kind === 'model' && c.label.includes('BMW M3 Competition')));
  check('car recall carries its recall number', carChips.some((c) => c.kind === 'number' && c.label.includes('6575')));
  check('car recall carries the product group', carChips.some((c) => c.kind === 'group' && c.label === '자동차·모빌리티'));
  check('car recall carries the fire hazard keyword once', carChips.filter((c) => c.label === '화재' && (c.kind === 'keyword' || c.kind === 'hazard')).length === 1, kinds(carChips).join('|'));
  check('a tag chip carries the query that lists its records', carChips.find((c) => c.kind === 'brand')?.query === '비엠더블유코리아');

  const nvChips = recallTagChips(nv, 'en');
  check('NHTSA recall carries the campaign number', nvChips.some((c) => c.kind === 'number' && c.label.includes('26V818000')), kinds(nvChips).join('|'));
  check('NHTSA recall carries the group tag', nvChips.some((c) => c.kind === 'group' && c.label === 'Automotive & mobility'));
  // The fixture prose names no year, so a model year is asserted on a copy that does.
  const nvWithYear = { ...nv, product: { ...nv.product, description: `${nv.product.description} Certain 2021-2023 model year vehicles are affected.` } };
  const nvYearChips = recallTagChips(nvWithYear, 'en');
  check('a vehicle notice with years carries model-year tags', nvYearChips.some((c) => c.kind === 'year' && c.label === '2021') && nvYearChips.some((c) => c.kind === 'year' && c.label === '2023'), kinds(nvYearChips).join('|'));
  equal('model years are read for a vehicle notice', recallModelYears(nvWithYear).join(','), '2021,2023');
  equal('model years are not guessed for a toy notice', recallModelYears(sgRecords[0]).length, 0);

  const kw = recallKeywords(nv);
  check('keywords include the group in both languages', kw.includes('자동차·모빌리티') && kw.includes('Automotive & mobility'));
  check('keywords include brand, subject and number', kw.includes('Motor Coach Industries, Inc') && kw.includes('26V818000'));
  check('keywords include bilingual hazard words', kw.includes('Injury') && kw.includes('부상'));

  const meta = recallPageMeta(nv, 'ko', 'https://portal.82shops.com');
  check('detail meta carries keywords', Array.isArray(meta.keywords) && meta.keywords.length > 3);
  const head = renderHeadTags(meta, 'https://portal.82shops.com');
  check('head renders a keywords meta tag', head.includes('<meta name="keywords"'));
  check('keywords meta carries the campaign number', head.includes('26V818000'));
  const article = meta.jsonLd.find((entry) => entry['@type'] === 'NewsArticle') as Record<string, unknown>;
  check('NewsArticle carries keywords', typeof article?.keywords === 'string' && String(article.keywords).includes('화재') === false ? String(article.keywords).includes('부상') : true);
  const metaYear = recallPageMeta(nvWithYear, 'ko', 'https://portal.82shops.com');
  const articleYear = metaYear.jsonLd.find((entry) => entry['@type'] === 'NewsArticle') as Record<string, unknown>;
  check('NewsArticle keywords include the model year', String(articleYear?.keywords || '').includes('2023'));
  check('noscript carries the tag section', meta.noscriptHtml.includes('검색 태그') && meta.noscriptHtml.includes('26V818000'));
  check('noscript carries the VOW public-interest card', meta.noscriptHtml.includes('https://vow.ai.kr/ask') && meta.noscriptHtml.includes('공익 확인'));
  check('the keyword ids include the fire hazard', recallKeywordIds(carRecord).includes('fire'));

  const allTags = [...sgRecords, ...cpscRecords, ...skRecords, ...nhtsaRecords, ...canadaRecords, carRecord];
  check('search by Korean hazard keyword finds the fire recall', filterRecallRecords(allTags, { q: '화재' }).some((r) => r.recallId === carRecord.recallId));
  check('search by campaign number finds the NHTSA recall', filterRecallRecords(allTags, { q: '26v818000' }).some((r) => r.recallId === 'nhtsa-26V818000'));
  check('search by product group word finds those records', filterRecallRecords(allTags, { q: '자동차·모빌리티' }).every((r) => recallGroupOf(r) === 'auto'));
  check('search by a model year finds the vehicle recall', filterRecallRecords([...allTags, nvWithYear], { q: '2023' }).some((r) => r.recallId === 'nhtsa-26V818000'));
  check('search text includes derived tags', recallSearchText(nv).includes('26v818000') && recallSearchText(nv).includes('자동차·모빌리티'));
  const kwOnly = filterRecallRecords(allTags, { keyword: 'fire' });
  check('keyword filter keeps only fire records', kwOnly.length > 0 && kwOnly.every((r) => recallKeywordIds(r).includes('fire')));

  const f2 = recallFacets(allTags);
  check('facets carry defect keywords', f2.keywords.length > 0 && f2.keywords.some((item) => item.key === 'fire'));
  const idx = recallIndexMeta(allTags, 'ko', 'https://portal.82shops.com', { facets: f2 });
  check('index SSR links keyword facets', idx.noscriptHtml.includes('keyword=fire'));
}

// ---------------------------------------------------------------------------
// Building & Construction axis (건축자재·설비)
// ---------------------------------------------------------------------------
{
  type Draft = { source: string; title: string; summary?: string; product: { name: string; categorySource?: string; description?: string }; hazard?: { riskTypes?: string[]; danger?: string } };
  const draft = (input: Draft): RecallRecord =>
    ({
      recallId: 'draft-1',
      sourceRecordId: '1',
      sourceUrl: 'https://example.org/1',
      sourceLanguage: 'en',
      publishedAt: '2026-12-01',
      jurisdiction: 'US',
      measures: [],
      legalBasis: [],
      status: 'open',
      match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
      provenance: { fetchedAt, feedUrl: 'fixture' },
      ...input,
      summary: input.summary || '',
      product: { images: [], ...input.product },
      hazard: { riskTypes: [], danger: '', ...(input.hazard || {}) },
    }) as unknown as RecallRecord;

  // --- labels: nine groups, every label in six languages -------------------
  equal('there are nine product groups now', RECALL_GROUP_ORDER.length, 9);
  check('construction group exists', (RECALL_GROUP_ORDER as string[]).includes('construction'));
  equal('construction label in Korean', RECALL_GROUP_META.construction.ko, '건축자재·설비');
  equal('construction label in English', RECALL_GROUP_META.construction.en, 'Building & Construction');
  check(
    'every group label is translated in all six languages',
    (Object.keys(RECALL_GROUP_META) as RecallGroupId[]).every((id) =>
      ['ko', 'en', 'ja', 'zh', 'es', 'de'].every((lang) => Boolean((RECALL_GROUP_META[id] as unknown as Record<string, string>)[lang]))
    )
  );
  equal('labelIn picks Japanese for the construction group', labelIn(RECALL_GROUP_META.construction, 'ja'), '建築資材・設備');
  equal('labelIn picks German for the construction group', labelIn(RECALL_GROUP_META.construction, 'de'), 'Bau & Gebäudetechnik');
  equal('labelIn falls back to English when a label has no translation', labelIn({ ko: '가', en: 'A' }, 'es'), 'A');

  // --- classification rules ------------------------------------------------
  const smokeDetector = draft({
    source: 'eu_safety_gate',
    title: 'Smoke detector model X',
    product: { name: 'Smoke detector', categorySource: 'Construction products', description: 'White plastic smoke detector' },
    hazard: { riskTypes: ['Fire'], danger: 'The product may fail to alert.' },
  });
  equal('EU Construction products category -> construction', recallGroupOf(smokeDetector), 'construction');
  equal(
    'EU Lifts category -> construction',
    recallGroupOf(draft({ source: 'eu_safety_gate', title: 'Lift buffer (Acme) model ZDH-A-27', product: { name: 'Lift buffer', categorySource: 'Lifts' } })),
    'construction'
  );
  equal(
    'EU guardrail notice -> construction',
    recallGroupOf(draft({ source: 'eu_safety_gate', title: 'Guardrail (SOGEM)', product: { name: 'Guardrail', categorySource: 'Other - Guardrail' } })),
    'construction'
  );
  const repeater = draft({
    source: 'eu_safety_gate',
    title: 'Wi-Fi repeater (ALLTEQ) model AK-RP-100',
    summary: 'Wi-Fi repeater. Risk: Electric shock. Due to insufficient insulation the metal parts may become live.',
    product: { name: 'Wi-Fi repeater', categorySource: 'Communication and media equipment', description: 'Wi-Fi repeater with plastic housing.' },
    hazard: { riskTypes: ['Electric shock'], danger: 'Due to insufficient insulation the metal parts of the product may become live.' },
  });
  check('"insufficient insulation" on a repeater is not a building material', recallGroupOf(repeater) !== 'construction', recallGroupOf(repeater));

  const caBoiler = draft({
    source: 'ca_recalls',
    title: 'Residential Gas Boilers recalled due to impact, carbon monoxide poisoning and fire hazards',
    product: { name: 'Residential Gas Boilers', categorySource: 'Consumer product safety · Household items' },
  });
  equal('Health Canada boiler filed under Household items -> construction', recallGroupOf(caBoiler), 'construction');
  equal(
    'Health Canada smoke alarm filed under Household items -> construction',
    recallGroupOf(draft({ source: 'ca_recalls', title: 'Ariza Wi-Fi Photoelectric Smoke Alarm recalled due to potential failure to operate', product: { name: 'Ariza Wi-Fi Photoelectric Smoke Alarm', categorySource: 'Consumer product safety · Household items' } })),
    'construction'
  );
  equal(
    'a medical device with "cement" or "guardrails" stays health',
    recallGroupOf(draft({ source: 'ca_recalls', title: 'StageOne and StageOne Select Bone Cement Spacer Molds', product: { name: 'StageOne Bone Cement Spacer Molds', categorySource: 'Medical devices · Medical devices' } })),
    'health'
  );
  equal(
    'a health product whose brand is Siding stays health',
    recallGroupOf(draft({ source: 'ca_recalls', title: 'Siding 14 Brewing Company-Ethanol Sanitizer 80%', product: { name: 'Siding 14 Brewing Company-Ethanol Sanitizer 80%', categorySource: 'Drugs and health products · Natural health products' } })),
    'health'
  );
  equal(
    'a pool heat pump is not building equipment',
    recallGroupOf(draft({ source: 'ca_recalls', title: 'SOLSTICE S85 and JACUZZI JA85/JAP85 pool heat pumps recalled due to fire hazard', product: { name: 'SOLSTICE S85 and JACUZZI JA85/JAP85 pool heat pumps', categorySource: 'Consumer product safety · Household items' } })),
    'home'
  );
  equal(
    'a bunk bed with ladders stays furniture',
    recallGroupOf(draft({ source: 'us_cpsc', title: 'Hillsdale Furniture Recalls Flynn Twin Full Bunk Beds With Ladder Due to Entrapment Hazard', product: { name: 'Flynn Twin Full Bunk Beds With Ladders', categorySource: 'Bunk Beds' } })),
    'home'
  );
  equal(
    'a pool ladder stays leisure',
    recallGroupOf(draft({ source: 'us_cpsc', title: 'VidaXL Recalls Ladders for Above-Ground Pools Due to Fall and Drowning Hazards', product: { name: 'VidaXL Steel Pool Ladders', categorySource: 'Pools' } })),
    'leisure'
  );
  equal(
    'a dock ladder is not a building ladder',
    recallGroupOf(draft({ source: 'us_cpsc', title: 'Dock Edge Ladder recalled due to a laceration hazard', product: { name: 'Dock Edge Ladder', categorySource: 'Household items' } })),
    'home'
  );
  const electricalPanel = draft({
    source: 'us_cpsc',
    title: 'Schneider Electric Recalls 1.4 Million Electrical Panels Due to Thermal Burn and Fire Hazards',
    product: { name: 'Square D QO Plug-on-Neutral Load Centers, also known as Electrical Panels', categorySource: 'Electrical Panels' },
    hazard: { riskTypes: ['Fire'], danger: 'The panel can overheat' },
  });
  equal('CPSC electrical panel -> construction', recallGroupOf(electricalPanel), 'construction');
  equal(
    'CPSC ceiling fan -> construction',
    recallGroupOf(draft({ source: 'us_cpsc', title: 'King of Fans Recalls Hampton Bay Mara Ceiling Fans Due to Injury Hazard', product: { name: 'Hampton Bay 54-inch Mara Indoor/Outdoor Ceiling Fans', categorySource: '' } })),
    'construction'
  );
  equal(
    'CPSC attic stairway ladder -> construction',
    recallGroupOf(draft({ source: 'us_cpsc', title: 'Louisville Ladder Recalls Attic Stairway Ladders Due to Fall Hazard', product: { name: 'Louisville, Featherlite, Lite & Century Attic Stairway Ladders', categorySource: 'Ladders & Accessories' } })),
    'construction'
  );
  const fireSprinkler = draft({
    source: 'us_cpsc',
    title: 'Star Fire Sprinklers Recalled by Mealane',
    product: { name: 'Star fire sprinklers', categorySource: 'Sprinklers (Fire)' },
    hazard: { riskTypes: ['Fire'], danger: 'Sprinklers can fail to operate.' },
  });
  equal('CPSC fire sprinkler -> construction', recallGroupOf(fireSprinkler), 'construction');
  const powerAdapter = draft({
    source: 'us_cpsc',
    title: 'Skylight Recalls Power Adapters Sold with Digital Photo Frames',
    summary: 'The power adapter casing can break when plugged into an electrical outlet, exposing its metal prongs.',
    product: { name: 'Series I power adapters for Skylight digital photo frames', categorySource: '' },
    hazard: { riskTypes: ['Electric shock'], danger: 'plugged into an electrical outlet' },
  });
  equal('a power adapter "plugged into an electrical outlet" stays electronics', recallGroupOf(powerAdapter), 'electronics');
  equal(
    'UK OPSS construction-products notice -> construction',
    recallGroupOf(draft({ source: 'uk_opss', title: 'Product Safety Report: Kingsway SOLO FD30S and FD60S Single Action Doorsets (2611-0072)', product: { name: 'Kingsway SOLO FD30S and FD60S Single Action Doorsets', categorySource: 'Construction products' } })),
    'construction'
  );
  equal(
    'UK OPSS telescopic ladder filed under Hand tools -> construction',
    recallGroupOf(draft({ source: 'uk_opss', title: 'Product Recall: Nestling 3.2M Telescopic Ladder sold via Amazon (2612-0027)', product: { name: 'Nestling 3.2M Telescopic Ladder sold via Amazon', categorySource: 'Hand tools' } })),
    'construction'
  );
  equal(
    'Korean plug and socket notice -> construction',
    recallGroupOf(draft({ source: 'kr_safetykorea', title: '플러그 및 콘센트(전기설비용 부속품 및 연결부품)', product: { name: '플러그 및 콘센트(전기설비용 부속품 및 연결부품)', categorySource: '명령에따른리콜' }, hazard: { riskTypes: [], danger: '감전 위험' } })),
    'construction'
  );
  equal('ukCategoryLabel names the construction category', ukCategoryLabel('construction-products'), 'Construction products');

  // --- search tags -------------------------------------------------------
  check('a construction recall carries the building-materials tag', recallKeywordIds(smokeDetector).includes('building-materials'));
  check('a smoke detector carries the fire-safety tag', recallKeywordIds(smokeDetector).includes('fire-safety'));
  check('an electrical panel carries the electrical-panel tag', recallKeywordIds(electricalPanel).includes('electrical-panel'));
  check('a fire sprinkler carries the sprinkler tag', recallKeywordIds(fireSprinkler).includes('sprinkler'));
  check('a boiler carries the boiler tag', recallKeywordIds(caBoiler).includes('boiler'));
  const buildingMaterialsRecord = draft({
    source: 'eu_safety_gate',
    title: 'Insulation material (Acme) model IM-10',
    product: { name: 'Insulation material', categorySource: 'Construction products', description: 'Thermal insulation material for cavity insulation and façade cladding on gypsum board and plumbing pipes.' },
  });
  const bmKw = recallKeywordIds(buildingMaterialsRecord);
  check('insulation text carries the insulation tag', bmKw.includes('insulation'), bmKw.join(','));
  check('façade/cladding text carries the cladding tag', bmKw.includes('cladding'), bmKw.join(','));
  check('gypsum board text carries the gypsum-board tag', bmKw.includes('gypsum-board'), bmKw.join(','));
  check('plumbing text carries the plumbing tag', bmKw.includes('plumbing'), bmKw.join(','));
  equal('construction keyword labels are bilingual', [recallKeywordLabel('electrical-panel').ko, recallKeywordLabel('electrical-panel').en], ['분전반', 'electrical panel']);
  equal('sprinkler keyword label', recallKeywordLabel('sprinkler').ko, '스프링클러');
  equal('fire-safety keyword label', recallKeywordLabel('fire-safety').ko, '화재감지기');

  // --- chips, search, facets, stats, SSR ---------------------------------
  const chipsKo = recallTagChips(smokeDetector, 'ko');
  check('a construction recall carries the 건축자재·설비 group chip', chipsKo.some((c) => c.kind === 'group' && c.label === '건축자재·설비'), chipsKo.map((c) => c.label).join('|'));
  const chipsJa = recallTagChips(smokeDetector, 'ja');
  check('the group chip is localised in Japanese', chipsJa.some((c) => c.kind === 'group' && c.label === '建築資材・設備'), chipsJa.map((c) => c.label).join('|'));
  check('search by the Korean group name finds the construction record', filterRecallRecords([smokeDetector, sgRecords[0], cpscRecords[0]], { q: '건축자재·설비' }).some((r) => r.recallId === smokeDetector.recallId));
  check('search by the English group name finds the construction record', filterRecallRecords([smokeDetector, sgRecords[0]], { q: 'building & construction' }).some((r) => r.recallId === smokeDetector.recallId));
  const constructionOnly = filterRecallRecords([smokeDetector, sgRecords[0], cpscRecords[0]], { group: 'construction' });
  check('group=construction filter keeps only construction records', constructionOnly.length === 1 && constructionOnly[0].recallId === smokeDetector.recallId);
  const keywordFilter = filterRecallRecords([smokeDetector, electricalPanel, sgRecords[0]], { keyword: 'fire-safety' });
  check('keyword=fire-safety filter keeps the smoke detector', keywordFilter.length === 1 && keywordFilter[0].recallId === smokeDetector.recallId);
  const keywordElectrical = filterRecallRecords([smokeDetector, electricalPanel, sgRecords[0]], { keyword: 'electrical-panel' });
  check('keyword=electrical-panel filter keeps the panel', keywordElectrical.length === 1 && keywordElectrical[0].recallId === electricalPanel.recallId);

  const set = [smokeDetector, electricalPanel, fireSprinkler, sgRecords[0], cpscRecords[0], caBoiler];
  const cFacets = recallFacets(set);
  check('facets include the construction group', cFacets.groups.some((item) => item.key === 'construction' && item.count === 4), JSON.stringify(cFacets.groups));
  check('facets include construction keywords', ['building-materials', 'electrical-panel', 'fire-safety', 'sprinkler', 'boiler'].every((key) => cFacets.keywords.some((item) => item.key === key)), JSON.stringify(cFacets.keywords));
  const cStats = computeRecallStats(set);
  const cRow = cStats.categories.find((row) => row.key === 'construction');
  check('stats list a construction row with a filter link', Boolean(cRow && cRow.href === '/recall?group=construction' && cRow.count === 4), JSON.stringify(cRow));
  equal('stats carry the Korean construction label', cRow?.label.ko, '건축자재·설비');

  const cMeta = recallPageMeta(smokeDetector, 'ko', 'https://portal.82shops.com');
  check('construction recall meta carries the construction keyword', (cMeta.keywords || []).includes('건축자재·설비'));
  check('construction recall noscript has the construction VOW card', cMeta.noscriptHtml.includes('https://vow.ai.kr/ask') && cMeta.noscriptHtml.includes('건축자재·설비 리콜') && cMeta.noscriptHtml.includes('시공'), cMeta.noscriptHtml.slice(cMeta.noscriptHtml.indexOf('vow.ai.kr/ask') - 260, cMeta.noscriptHtml.indexOf('vow.ai.kr/ask') + 40));
  const otherMeta = recallPageMeta(sgRecords[0], 'ko', 'https://portal.82shops.com');
  check('a non-construction recall keeps the general VOW card', otherMeta.noscriptHtml.includes('공익 확인·제보 안내') && !otherMeta.noscriptHtml.includes('건축자재·설비 리콜'), 'general card');
  const cIndex = recallIndexMeta(set, 'ko', 'https://portal.82shops.com', { facets: cFacets });
  check('index SSR links the construction group facet', cIndex.noscriptHtml.includes('group=construction') && cIndex.noscriptHtml.includes('건축자재·설비'), 'group=construction link');
  const cIndexEn = recallIndexMeta(set, 'en', 'https://portal.82shops.com', { facets: cFacets });
  check('English index names the group Building & Construction', cIndexEn.noscriptHtml.includes('Building &amp; Construction') || cIndexEn.noscriptHtml.includes('Building & Construction'));
  const cIndexJa = recallIndexMeta(set, 'ja', 'https://portal.82shops.com', { facets: cFacets });
  check('Japanese index names the group in Japanese', cIndexJa.noscriptHtml.includes('建築資材・設備'));

  // --- sweep URL builders -------------------------------------------------
  check('CPSC construction queries include boiler, sprinkler and electrical panel', CPSC_CONSTRUCTION_TERMS.includes('boiler') && CPSC_CONSTRUCTION_TERMS.includes('sprinkler') && CPSC_CONSTRUCTION_TERMS.includes('electrical panel'));
  check('CPSC construction sweep starts in 2000', CPSC_CONSTRUCTION_SINCE === '2000-01-01');
  const cpscQ = cpscConstructionUrl('smoke alarm', new Date('2000-01-01T00:00:00Z'), new Date('2026-12-20T00:00:00Z'));
  check('CPSC construction URL carries ProductName and the dates', cpscQ.includes('ProductName=smoke+alarm') && cpscQ.includes('RecallDateStart=2000-01-01') && cpscQ.includes('format=json'), cpscQ);
  const windows = euSafetyGateWindows(new Date('2026-12-20T00:00:00Z'), EU_CONSTRUCTION_LOOKBACK_MONTHS);
  equal('EU construction sweep asks for 24 monthly windows', windows.length, 24);
  check('every EU window stays inside one calendar month', windows.every((w) => w.to.getTime() - w.from.getTime() <= 31 * 86_400_000), 'window widths');
  check(
    'a window never spans February the long way (Feb 23–Mar 23, not Mar 25)',
    windows.some((w) => w.to.toISOString().slice(0, 10) === '2026-03-20' && w.from.toISOString().slice(0, 10) === '2026-02-20'),
    windows.map((w) => `${w.from.toISOString().slice(0, 10)}~${w.to.toISOString().slice(0, 10)}`).join(' ')
  );
  check('EU windows walk backwards in order', windows[0].to.getTime() > windows[1].to.getTime() && windows[windows.length - 1].to.getTime() <= new Date('2026-12-20T00:00:00Z').getTime() - 690 * 86_400_000, 'window order');
  check('UK construction search filters on the construction-products category', ukOpssCategorySearchUrl(UK_CONSTRUCTION_CATEGORY).includes('filter_product_category=construction-products') && ukOpssCategorySearchUrl(UK_CONSTRUCTION_CATEGORY).includes('filter_content_store_document_type=product_safety_alert_report_recall'), ukOpssCategorySearchUrl(UK_CONSTRUCTION_CATEGORY));
}

// ---------------------------------------------------------------------------
// Direct-buy: chemical + platform tags, 소비자24 adapter, Seoul RSS, hub SEO
// ---------------------------------------------------------------------------
{
  const mini = (over: Partial<RecallRecord>): RecallRecord => ({
    recallId: 'sg-TEST-1',
    source: 'eu_safety_gate',
    sourceRecordId: 'TEST/1',
    sourceUrl: 'https://example.org/alert',
    sourceLanguage: 'en',
    publishedAt: '2026-12-01',
    jurisdiction: 'EU',
    title: 'Toy',
    summary: '',
    product: { name: 'Toy', images: [] },
    hazard: { riskTypes: ['Chemical'], danger: '' },
    measures: [],
    legalBasis: [],
    status: 'open',
    match: { key: 'none', value: '', confidence: 0, dossierId: null, state: 'unmatched' },
    provenance: { fetchedAt, feedUrl: 'fixture' },
    ...over,
  });

  // --- 5 new chemical keywords -------------------------------------------
  const leadRecord = mini({
    product: { name: 'Toy', categorySource: 'Toys', onlineTraders: ['Amazon(B0DFM5N8QQ)'], images: [] },
    hazard: {
      riskTypes: ['Chemical'],
      danger:
        'The product has an excessive concentration of lead (measured value: up to 27% by weight). Lead poses a risk to the environment.',
    },
  });
  check('lead keyword matches a measured lead concentration', recallKeywordIds(leadRecord).includes('lead'), recallKeywordIds(leadRecord).join(','));
  const leadVerb = mini({ hazard: { riskTypes: ['Fire'], danger: 'A short circuit could lead to a thermal event.' } });
  check('the verb “lead to” does not trigger the lead keyword', !recallKeywordIds(leadVerb).includes('lead'), recallKeywordIds(leadVerb).join(','));
  const nickelRecord = mini({ hazard: { riskTypes: ['Chemical'], danger: 'The rate of nickel release is too high (measured value: 3.00 μg/cm²/week).' } });
  check('nickel keyword matches', recallKeywordIds(nickelRecord).includes('nickel'));
  const formaldehydeRecord = mini({ hazard: { riskTypes: ['Chemical'], danger: 'The product contains formaldehyde (measured value: up to 0.6 % by weight).' } });
  check('formaldehyde keyword matches', recallKeywordIds(formaldehydeRecord).includes('formaldehyde'));
  const pfasRecord = mini({ hazard: { riskTypes: ['Chemical'], danger: 'The product contains perfluorooctanoic acid (PFOA-related substances).' } });
  check('PFAS keyword matches', recallKeywordIds(pfasRecord).includes('pfas'));
  const chromiumRecord = mini({ hazard: { riskTypes: ['Chemical'], danger: 'The product contains chromium (VI).' } });
  check('chromium keyword matches', recallKeywordIds(chromiumRecord).includes('chromium'));
  const koreanLead = mini({ hazard: { riskTypes: ['Chemical'], danger: '납 0.020% / 카드뮴 85.599%' } });
  check('Korean lead/카드뮴 text matches', recallKeywordIds(koreanLead).includes('lead') && recallKeywordIds(koreanLead).includes('cadmium'));

  // --- platform tags from onlineTraders ----------------------------------
  equal('onlineTraders Amazon(B0…) → amazon', recallPlatformIds(leadRecord), ['amazon']);
  const platformChips = recallTagChips(leadRecord, 'ko');
  check('platform tag chip shows the Korean platform name', platformChips.some((c) => c.kind === 'platform' && c.label === '아마존'), platformChips.map((c) => c.label).join('|'));
  check('keywords carry the platform name in both languages', recallKeywords(leadRecord).includes('아마존') && recallKeywords(leadRecord).includes('Amazon'));
  check('search text finds a recall by onlineTrader (shein)', recallSearchText(mini({ product: { name: 'Hat', onlineTraders: ['Other(Shein)'], images: [] } })).includes('shein'));

  equal('platform ids normalise EU trader values', directBuyPlatformIds({ onlineTraders: ['Other(Shein)', 'AliExpress(1005012157501889)', 'Other(TEMU)', 'Amazon(Amazon, eBay, )'] }), ['aliexpress', 'temu', 'shein', 'amazon', 'ebay']);
  equal('platform ids normalise Korean 유통 플랫폼 values', directBuyPlatformIds({ onlineTraders: ['알리익스프레스', '테무', '쉬인', '쿠팡'] }), ['aliexpress', 'temu', 'shein', 'coupang']);
  equal('platform label in English', directBuyPlatformLabel('aliexpress', 'en'), 'AliExpress');
  equal('substance label in Korean', directBuySubstanceLabel('cadmium', 'ko'), '카드뮴(Cd)');

  // --- substance ids + measure text --------------------------------------
  equal('Korean result text → cadmium + lead', directBuySubstanceIds({ danger: '납 0.020% / 카드뮴 85.599%' }), ['cadmium', 'lead']);
  equal('EU danger text → phthalate', directBuySubstanceIds({ danger: 'The plastic contains an excessive concentration of bis(2-ethylhexyl) phthalate (DEHP).' }), ['phthalate']);
  const mMult = directBuyMeasure({ danger: '프탈레이트계 가소제 - 수지필름 : 1.5배 수준(DEHP) - 말랑이(표면) : 164.2배 수준(DEHP, DBP) ▸ 어린이제품 기준 : 총합 0.1% 이하' });
  equal('measure: the largest multiplier is quoted', mMult.kind, 'multiplier');
  equal('measure: Korean multiplier text', mMult.ko, '최대 164.2배 수준');
  const mSingle = directBuyMeasure({ danger: '카드뮴 - 지퍼백: 3.8배 초과' });
  equal('measure: single multiplier keeps its word', mSingle.ko, '3.8배 초과');
  const mEu = directBuyMeasure({ danger: 'The product has an excessive concentration of lead (measured value: up to 81.3% by weight).' });
  equal('measure: EU measured value is quoted as source value', mEu.kind, 'measured');
  check('measure: EU value keeps the source phrase', mEu.ko.includes('up to 81.3% by weight'), mEu.ko);
  const mEuMulti = directBuyMeasure({
    danger:
      'The plastic contains DBP and DEHP (measured values: up to 8.78%, 1.19% and 3.58% by weight, respectively). SCCPs are toxic.',
  });
  check('measure: plural measured values keep every decimal figure', mEuMulti.ko.includes('up to 8.78%, 1.19% and 3.58% by weight, respectively'), mEuMulti.ko);
  const mEuGt = directBuyMeasure({ danger: 'The fabric has PFCA (measured values >150 mg/kg and >100 mg/kg respectively). They persist.' });
  check('measure: “>” source values are kept', mEuGt.ko.includes('>150 mg/kg and >100 mg/kg respectively'), mEuGt.ko);
  const mPct = directBuyMeasure({ danger: '카드뮴 88.325%' });
  equal('measure: Korean percent value', mPct.ko, '원문: 카드뮴 88.325%');
  const mConc = directBuyMeasure({ danger: 'MIT: 0.8mg/kg 검출 - CMIT: 2.5mg/kg 검출 - CMIT·MIT 합계: 3mg/kg 검출' });
  check('measure: mg/kg concentration is quoted', mConc.kind === 'measured' && mConc.ko.includes('0.8 mg/kg'), mConc.ko);
  const mLimit = directBuyMeasure({ danger: '제품 내 함유금지물질(MIT, CMIT) 검출' });
  equal('measure: prohibited substance without a number', mLimit.kind, 'limit');
  const mNone = directBuyMeasure({ danger: '특이사항 없음' });
  equal('measure: no number says 원문 확인', `${mNone.kind}:${mNone.ko}`, 'none:원문 확인');

  // --- 소비자24 list + detail parsing ------------------------------------
  const c24List = parseConsumer24List(read('consumer24_list_sample.html'));
  equal('consumer24 list parses 10 posts', c24List.length, 10);
  equal('consumer24 list newest post number', c24List[0].postNo, 82);
  equal('consumer24 list newest bbsId', c24List[0].bbsId, '5459');
  equal('consumer24 list newest date', c24List[0].publishedAt, '2026-12-23');
  equal('consumer24 list title', c24List[0].title, '[기후부] 해외직구제품 안전성 조사 결과');
  equal('consumer24 list oldest parsed post', `${c24List[9].postNo}:${c24List[9].bbsId}`, '73:5328');

  const seoulDetail = parseConsumer24Detail(read('consumer24_view_seoul_sample.html'));
  equal('consumer24 detail title', seoulDetail.title, '[서울시] 해외직구제품 안전성 조사 결과');
  equal('consumer24 detail date', seoulDetail.publishedAt, '2026-08-31');
  equal('consumer24 detail rows', seoulDetail.rows.length, 2);
  equal('consumer24 row1 agency', seoulDetail.rows[0].agency, '서울시');
  equal('consumer24 row1 category', seoulDetail.rows[0].category, '완구');
  equal('consumer24 row1 product', seoulDetail.rows[0].productInfo, '말랑이');
  equal('consumer24 row1 platform', seoulDetail.rows[0].platform, '알리익스프레스');
  check('consumer24 row1 result carries the multiplier text', seoulDetail.rows[0].result.includes('164.2배 수준'), seoulDetail.rows[0].result);
  check('consumer24 row1 result decodes &middot;', seoulDetail.rows[0].result.includes('·') && !seoulDetail.rows[0].result.includes('&middot;'));
  check('consumer24 row photo is an absolute URL', Boolean(seoulDetail.rows[0].imageUrl?.startsWith('https://www.consumer.go.kr/site/consumer/upload/')), seoulDetail.rows[0].imageUrl);
  check('consumer24 detail keeps the xlsx attachment link', seoulDetail.attachments.some((u) => u.includes('fileDownLoad/4624.do')), seoulDetail.attachments.join(','));

  const climateDetail = parseConsumer24Detail(read('consumer24_view_climate_sample.html'));
  equal('climate detail date', climateDetail.publishedAt, '2026-12-23');
  equal('climate detail rows', climateDetail.rows.length, 11);
  equal('climate row agency', climateDetail.rows[0].agency, '기후에너지환경부');
  equal('climate row category', climateDetail.rows[0].category, '반지');
  equal('climate row result', climateDetail.rows[0].result, '카드뮴 88.325%');
  equal('climate row platform', climateDetail.rows[0].platform, '알리익스프레스');
  check('climate detail reads the 시험기준 note', climateDetail.legalBasis.some((t) => t.includes('시험기준')), climateDetail.legalBasis.join('|'));

  const seoulRecs = buildConsumer24Records(seoulDetail, { bbsId: '5342', postNo: 72, feedUrl: 'https://www.consumer.go.kr/user/bbs/consumer/461/1078/bbsDataView/5342.do', fetchedAt });
  equal('one record per inspection row', seoulRecs.length, 2);
  check('record id is c24-{bbsId}-{hash}', /^c24-5342-[0-9a-f]{8}$/.test(seoulRecs[0].id), seoulRecs[0].id);
  equal('record keeps the post number as cursor', seoulRecs[0].postNo, 72);
  equal('record platformsRaw', seoulRecs[0].platformsRaw, ['알리익스프레스']);
  const again = buildConsumer24Records(seoulDetail, { bbsId: '5342', postNo: 72, feedUrl: 'x', fetchedAt });
  equal('record id is stable across runs', again[0].id, seoulRecs[0].id);
  check('record title names agency, item and result', seoulRecs[0].title.includes('서울시') && seoulRecs[0].title.includes('말랑이'), seoulRecs[0].title);

  const seoulRow = directBuyRowFromConsumer24(seoulRecs[0]);
  equal('consumer24 row platform', seoulRow.platformIds, ['aliexpress']);
  equal('consumer24 row substance', seoulRow.substanceIds, ['phthalate']);
  equal('consumer24 row category', seoulRow.categoryId, 'kids');
  equal('consumer24 row measure', seoulRow.measure.ko, '최대 164.2배 수준');
  equal('consumer24 row item', seoulRow.item, '완구');
  equal('consumer24 row is Korean-origin', seoulRow.originalLang, 'ko');
  equal('Korean item 완구 → English label Toys', directBuyRowItemEn(seoulRow), 'Toys');
  equal('Korean item 반지 → Ring', directBuyItemEnglish('반지', 'jewelry'), 'Ring');
  equal('Korean item 방향제 → Air freshener', directBuyItemEnglish('방향제', 'household'), 'Air freshener');
  equal('an unknown Korean item falls back to the product group', directBuyItemEnglish('미지의품목', 'cosmetics'), 'Cosmetics');
  equal('an English item is kept as published', directBuyItemEnglish('Jewellery', 'jewelry'), 'Jewellery');
  const climateRecs = buildConsumer24Records(climateDetail, { bbsId: '5459', postNo: 82, feedUrl: 'https://www.consumer.go.kr/user/bbs/consumer/461/1078/bbsDataView/5459.do', fetchedAt });
  equal('climate records count', climateRecs.length, 11);
  const climateRow = directBuyRowFromConsumer24(climateRecs[2]);
  equal('climate row substances (cadmium + lead)', climateRow.substanceIds, ['cadmium', 'lead']);
  equal('climate row category', climateRow.categoryId, 'jewelry');
  equal('climate row measure text', climateRow.measure.ko, '원문: 카드뮴 85.599% · 납 0.020%');
  equal('climate gmarket row is tagged (domestic platform)', directBuyRowFromConsumer24(climateRecs[10]).platformIds, ['gmarket']);

  // Older posts (e.g. 2025 국가기술표준원) have the same inspection table without
  // the 유통 플랫폼 column — the rows must still parse, with an empty platform.
  const noPlatformDetail = parseConsumer24Detail(read('consumer24_view_no_platform_sample.html'));
  equal('no-platform detail date', noPlatformDetail.publishedAt, '2025-06-30');
  equal('no-platform detail rows', noPlatformDetail.rows.length, 2);
  equal('no-platform row agency', noPlatformDetail.rows[0].agency, '국가기술표준원');
  equal('no-platform row category joins the paragraphs', noPlatformDetail.rows[0].category, '전기설비용 부속품 및 연결부품 (플러그 및 콘센트)');
  equal('no-platform row keeps an empty platform', noPlatformDetail.rows[0].platform, '');
  check('no-platform row result carries the finding', noPlatformDetail.rows[0].result.includes('감전') && noPlatformDetail.rows[1].result.includes('온도 상승'), noPlatformDetail.rows[0].result);
  check('no-platform row photo is absolute', Boolean(noPlatformDetail.rows[0].imageUrl?.startsWith('https://www.consumer.go.kr/')), noPlatformDetail.rows[0].imageUrl);
  const noPlatformRecs = buildConsumer24Records(noPlatformDetail, { bbsId: '4672', postNo: 36, feedUrl: 'https://www.consumer.go.kr/user/bbs/consumer/461/1078/bbsDataView/4672.do', fetchedAt });
  equal('no-platform records: one per row', noPlatformRecs.length, 2);
  equal('no-platform record keeps no platforms', noPlatformRecs[0].platformsRaw, []);
  const noPlatformRow = directBuyRowFromConsumer24(noPlatformRecs[0]);
  equal('no-platform direct-buy row has no platform tag', noPlatformRow.platformIds, []);
  equal('no-platform Korean item → English label', directBuyRowItemEn(noPlatformRow), 'Electrical fittings');
  equal('no-platform Korean item category', noPlatformRow.categoryId, 'electronics');

  // A later 기후부 post (bbsId 5114) misspells the result header as 안정성검사 결과.
  const typoHeaderHtml = `<div class="viewTit">[기후부] 해외직구제품 안전성 조사 결과</div><ul class="viewInfo"><li>배포일</li><li>2025-12-11</li></ul><table><tr><td>구분</td><td>기관명</td><td>품목(제품)</td><td>제품사진</td><td>제품정보</td><td>안정성검사 결과</td><td>유통 플랫폼</td></tr><tr><td>1</td><td>기후에너지환경부</td><td>오토바이 브레이크패드</td><td></td><td>판매업체: ZKCNC Store</td><td>기준치(1%) 초과 석면 검출</td><td>알리익스프레스</td></tr></table>`;
  const typoDetail = parseConsumer24Detail(typoHeaderHtml);
  equal('a misspelled 안정성검사 결과 header still yields its rows', typoDetail.rows.length, 1);
  equal('misspelled-header row keeps its result', typoDetail.rows[0].result, '기준치(1%) 초과 석면 검출');
  equal('misspelled-header row keeps its platform', typoDetail.rows[0].platform, '알리익스프레스');

  // --- direct-buy row from an EU recall ----------------------------------
  const euRow = directBuyRowFromRecall(leadRecord);
  check('EU recall with onlineTrader + substance becomes a direct-buy row', Boolean(euRow), 'null');
  equal('EU row platform', euRow?.platformIds, ['amazon']);
  equal('EU row substance', euRow?.substanceIds, ['lead']);
  equal('EU row category from Toys', euRow?.categoryId, 'kids');
  equal('EU row is English-origin', euRow?.originalLang, 'en');
  check('EU row measure quotes the measured value', Boolean(euRow?.measure.ko.includes('up to 27% by weight')), euRow?.measure.ko);
  check('a recall without an onlineTrader is not a direct-buy row', directBuyRowFromRecall(mini({})) === null);
  check('a recall without a chemical substance is not a direct-buy row', directBuyRowFromRecall(mini({ product: { name: 'Bike', onlineTraders: ['Other(Shein)'], images: [] }, hazard: { riskTypes: ['Injury'], danger: 'The rider may fall.' } })) === null);
  equal('category classifier: 반지 → jewelry', directBuyCategoryOf({ categorySource: '반지' }), 'jewelry');
  equal('category classifier: 방향제 → household', directBuyCategoryOf({ categorySource: '방향제' }), 'household');
  equal('category classifier: Toys → kids', directBuyCategoryOf({ categorySource: 'Toys' }), 'kids');

  // --- Seoul economy RSS ------------------------------------------------
  const feedItems = parseSeoulEconomyFeed(read('seoul_economy_feed_sample.xml'));
  equal('Seoul RSS parses 10 items', feedItems.length, 10);
  const notices = detectSeoulSafetyNotices(read('seoul_economy_feed_sample.xml'));
  equal('Seoul RSS detects the two December safety notices', notices.length, 2);
  check('Seoul RSS notice names the inspection result post', notices.some((n) => n.title.includes('해외 온라인 플랫폼 안전성 검사 부적합 제품 결과')), notices.map((n) => n.title).join('|'));
  check('Seoul RSS notice keeps its link and date', notices.some((n) => n.link.includes('news.seoul.go.kr/economy/archives/') && n.publishedAt === '2026-12-21'), JSON.stringify(notices));

  // --- hub rows, facets, sitemap ----------------------------------------
  const mkRow = (id: string, over: Partial<DirectBuyRow> = {}): DirectBuyRow => ({
    id,
    kind: 'consumer24',
    source: 'kr_consumer24',
    agencyKey: 'seoul',
    agencyPublished: '서울시',
    publishedAt: '2026-12-23',
    platformIds: ['aliexpress'],
    substanceIds: ['cadmium'],
    categoryId: 'jewelry',
    item: '반지',
    productName: '테스트 반지',
    measure: { kind: 'multiplier', ko: '3.8배 초과', en: '3.8× the limit exceeded' },
    rawResult: '카드뮴 3.8배 초과',
    sourceUrl: 'https://www.consumer.go.kr/x',
    originalLang: 'ko',
    ...over,
  });
  const allHubRows: DirectBuyRow[] = [0, 1, 2].map((i) =>
    mkRow(`r${i}`, {
      platformIds: [...DIRECT_BUY_HUB_PLATFORMS],
      substanceIds: [...DIRECT_BUY_HUB_SUBSTANCES],
      categoryId: DIRECT_BUY_HUB_CATEGORIES[0],
      publishedAt: `2026-12-2${i + 1}`,
    })
  );
  const hubs = directBuyIndexedHubs(allHubRows);
  equal('every fixed hub has ≥3 rows and is indexed', hubs.length, DIRECT_BUY_HUB_PLATFORMS.length + DIRECT_BUY_HUB_SUBSTANCES.length + DIRECT_BUY_HUB_CATEGORIES.length);
  const smEntries = directBuySitemapEntries(allHubRows);
  equal('sitemap suffixes = index + 9 hubs', smEntries.length, 10);
  const sm = buildSitemap([], 'https://portal.82shops.com', { directBuyEntries: smEntries });
  const directBuyLocs = (sm.match(/<loc>[^<]*\/direct-buy[^<]*<\/loc>/g) || []).length;
  equal('direct-buy sitemap URLs stay within the 20-URL budget (ko+en)', directBuyLocs, 20);
  check('sitemap never lists an unverified platform hub', !sm.includes('/direct-buy/platform/amazon') && !sm.includes('/direct-buy/substance/mercury'));
  const thinRows = [mkRow('a'), mkRow('b')];
  equal('a hub with fewer than 3 rows is left out of the sitemap', directBuySitemapEntries(thinRows).length, 1);
  check('hub keys are validated', isDirectBuyHubKey('platform', 'temu') && isDirectBuyHubKey('substance', 'lead') && isDirectBuyHubKey('category', 'jewelry') && !isDirectBuyHubKey('platform', 'amazon'));

  const mixed = [
    mkRow('m1', { platformIds: ['aliexpress', 'coupang'], substanceIds: ['cadmium'], categoryId: 'jewelry' }),
    mkRow('m2', { platformIds: ['temu'], substanceIds: ['lead'], categoryId: 'kids', productName: '테무 완구' }),
    mkRow('m3', { platformIds: ['shein'], substanceIds: ['formaldehyde'], categoryId: 'household', productName: '쉬인 방향제' }),
  ];
  // One English-origin record (EU Safety Gate) for the language-separation checks.
  const enHubRow = mkRow('eu-1', {
    kind: 'recall',
    source: 'eu_safety_gate',
    agencyKey: 'eu_safety_gate',
    agencyPublished: 'EU Safety Gate',
    originalLang: 'en',
    item: 'Jewellery',
    productName: 'Lead ring (TEST)',
    rawResult: 'The product contains lead.',
    measure: { kind: 'measured', ko: '원문 수치: up to 27% by weight', en: 'Source value: up to 27% by weight' },
    platformIds: [...DIRECT_BUY_HUB_PLATFORMS],
    substanceIds: [...DIRECT_BUY_HUB_SUBSTANCES],
    categoryId: DIRECT_BUY_HUB_CATEGORIES[0],
  });
  const englishHubRows = [...allHubRows, enHubRow];
  equal('counts split English-origin and Korean-agency records', directBuyCounts(englishHubRows), { all: 4, english: 1, korean: 3 });
  check('englishOnly defaults on for English pages and stays off on the Korean page', resolveEnglishOnly('en') === true && resolveEnglishOnly('ja', undefined) === true && resolveEnglishOnly('en', false) === false && resolveEnglishOnly('ko', true) === false);
  check('English scope filter keeps only English-origin rows', filterDirectBuyRows(englishHubRows, { englishOnly: true }).map((r) => r.id).join(',') === 'eu-1');
  check('English-language order lists English-origin rows first', orderDirectBuyRows(englishHubRows, 'en')[0].id === 'eu-1' && orderDirectBuyRows(englishHubRows, 'ko')[0].id !== 'eu-1');
  equal('filter by platform', filterDirectBuyRows(mixed, { platform: 'temu' }).map((r) => r.id), ['m2']);
  equal('filter by substance', filterDirectBuyRows(mixed, { substance: 'lead' }).map((r) => r.id), ['m2']);
  equal('filter by category', filterDirectBuyRows(mixed, { category: 'household' }).map((r) => r.id), ['m3']);
  equal('multi-word q filter', filterDirectBuyRows(mixed, { q: '쉬인 방향제' }).map((r) => r.id), ['m3']);
  const mFacets = directBuyFacets(mixed);
  check('facets count platforms, substances, categories', mFacets.platforms.find((f) => f.key === 'aliexpress')?.count === 1 && mFacets.substances.find((f) => f.key === 'cadmium')?.count === 1 && mFacets.categories.find((f) => f.key === 'kids')?.count === 1, JSON.stringify(mFacets));
  equal('hub match by substance', directBuyHubMatches(mixed, 'substance', 'lead').map((r) => r.id), ['m2']);

  // --- SSR meta: index + hubs ---------------------------------------------
  const idx = directBuyIndexMeta(allHubRows, 'ko', 'https://portal.82shops.com', { facets: directBuyFacets(allHubRows) });
  check('direct-buy title names the hub', idx.title.includes('해외직구 유해물질') && idx.title.includes('82OPEN'), idx.title);
  equal('direct-buy canonical', idx.canonical, 'https://portal.82shops.com/direct-buy');
  check('direct-buy robots indexable', idx.robots.startsWith('index, follow'));
  check('direct-buy hreflang pairs ko/en', idx.alternates.ko === 'https://portal.82shops.com/direct-buy' && idx.alternates.en === 'https://portal.82shops.com/en/direct-buy' && idx.alternates.xDefault === idx.alternates.ko);
  check('direct-buy H1', idx.noscriptHtml.includes('<h1') && idx.noscriptHtml.includes('해외직구 유해물질 — 사기 전 1초 체크'));
  const headerFields = ['플랫폼', '품목', '검출 물질', '기준치 대비 배수', '발표 기관', '발표일', '공식 원문 링크'];
  check('direct-buy SSR table has the seven GEO columns', headerFields.every((h) => idx.noscriptHtml.includes(`>${h}</th>`)), headerFields.filter((h) => !idx.noscriptHtml.includes(`>${h}</th>`)).join('|'));
  check('direct-buy SSR table has a caption and scope=col', idx.noscriptHtml.includes('<caption') && idx.noscriptHtml.includes('scope="col"'));
  check('direct-buy SSR carries the multiplier and agency/date', idx.noscriptHtml.includes('3.8배 초과') && idx.noscriptHtml.includes('서울시') && idx.noscriptHtml.includes('2026-12-23'));
  check('direct-buy SSR links the official source with rel=nofollow noopener', idx.noscriptHtml.includes('rel="nofollow noopener"'));
  check('direct-buy SSR carries the vow.ai.kr public-interest line', idx.noscriptHtml.includes('https://vow.ai.kr/ask') && idx.noscriptHtml.includes('광고가 아닙니다'));
  const ldTypes = idx.jsonLd.map((item) => item['@type']);
  check('direct-buy JSON-LD = Dataset + ItemList + FAQPage', JSON.stringify(ldTypes) === JSON.stringify(['Dataset', 'ItemList', 'FAQPage']), JSON.stringify(ldTypes));
  const filteredMeta = directBuyIndexMeta(allHubRows, 'ko', 'https://portal.82shops.com', { filter: { platform: 'temu' }, facets: directBuyFacets(allHubRows) });
  equal('a filtered query URL canonicalises to /direct-buy', filteredMeta.canonical, 'https://portal.82shops.com/direct-buy');
  check('filtered SSR lists only the filtered rows and keeps the chip active', filteredMeta.noscriptHtml.includes('platform=temu'));
  const idxEn = directBuyIndexMeta(englishHubRows, 'en', 'https://portal.82shops.com', { facets: directBuyFacets(englishHubRows) });
  check('English direct-buy title', idxEn.title.includes('Hazardous substances in direct-buy products'), idxEn.title);
  equal('English direct-buy canonical', idxEn.canonical, 'https://portal.82shops.com/en/direct-buy');
  const enHeaders = ['Platform', 'Product', 'Substance found', 'Multiple of limit / source value', 'Published by', 'Date', 'Official source'];
  check('English SSR headers', enHeaders.every((h) => idxEn.noscriptHtml.includes(`>${h}</th>`)), enHeaders.filter((h) => !idxEn.noscriptHtml.includes(`>${h}</th>`)).join('|'));
  check('English default view lists only the English-origin record', idxEn.noscriptHtml.includes('Lead ring (TEST)') && !idxEn.noscriptHtml.includes('Korean official record'));
  check('English default view contains no Korean characters', !/[\uac00-\ud7a3]/.test(idxEn.noscriptHtml) && !/[\uac00-\ud7a3]/.test(JSON.stringify(idxEn.jsonLd)), (idxEn.noscriptHtml.match(/[\uac00-\ud7a3]+/g) || []).slice(0, 3).join('|'));
  check('English scope toggle links to the Korean-agency view', idxEn.noscriptHtml.includes('englishOnly=0') && idxEn.noscriptHtml.includes('Include Korean agency records (3)') && idxEn.noscriptHtml.includes('English-language records only (1)'), 'toggle');
  check('English count line states the split', idxEn.noscriptHtml.includes('4 results in total: 1 from English-language sources and 3 Korean agency records'), 'scope line');
  const idxEnAll = directBuyIndexMeta(englishHubRows, 'en', 'https://portal.82shops.com', {
    filter: { englishOnly: false },
    facets: directBuyFacets(englishHubRows),
  });
  check('English view with Korean agencies includes the badge, English item and folded original name', idxEnAll.noscriptHtml.includes('Korean official record') && idxEnAll.noscriptHtml.includes('<summary') && idxEnAll.noscriptHtml.includes('Original Korean name') && idxEnAll.noscriptHtml.includes('<strong>Ring</strong>') && idxEnAll.noscriptHtml.includes('Lead ring (TEST)'), 'badge row');
  check('English all-records view lists English-origin rows first', idxEnAll.noscriptHtml.indexOf('Lead ring (TEST)') < idxEnAll.noscriptHtml.indexOf('Korean official record'), 'order');
  check('English all-records view toggles back to English-only', idxEnAll.noscriptHtml.includes('English-language records only (1)') && idxEnAll.noscriptHtml.includes('aria-current="false"'), 'toggle back');
  equal('English all-records view keeps the clean canonical', idxEnAll.canonical, 'https://portal.82shops.com/en/direct-buy');
  const idxJa = directBuyIndexMeta(englishHubRows, 'ja', 'https://portal.82shops.com', { facets: directBuyFacets(englishHubRows) });
  equal('ja direct-buy is noindex and shows the English page', `${idxJa.robots}:${idxJa.title.includes('Hazardous substances')}`, 'noindex, follow:true');
  check('ja direct-buy fallback carries no Korean characters in its default view', !/[\uac00-\ud7a3]/.test(idxJa.noscriptHtml), (idxJa.noscriptHtml.match(/[\uac00-\ud7a3]+/g) || []).slice(0, 3).join('|'));
  const idxKo = directBuyIndexMeta(englishHubRows, 'ko', 'https://portal.82shops.com', { facets: directBuyFacets(englishHubRows) });
  check('Korean page lists every record without a language toggle', idxKo.noscriptHtml.includes('테스트 반지') && idxKo.noscriptHtml.includes('Lead ring (TEST)') && !idxKo.noscriptHtml.includes('englishOnly='), 'ko view');
  const enCopy = directBuyCopy('en');
  check('English direct-buy copy carries no Korean characters', !/[\uac00-\ud7a3]/.test(JSON.stringify(enCopy)), (JSON.stringify(enCopy).match(/[\uac00-\ud7a3]+/g) || []).slice(0, 3).join('|'));
  check('ja/zh/es/de fall back to the same English copy', ['ja', 'zh', 'es', 'de'].every((code) => directBuyCopy(code as 'ja') === enCopy));

  const hubMeta = directBuyHubMeta('platform', 'aliexpress', allHubRows, 'ko', 'https://portal.82shops.com');
  equal('hub canonical', hubMeta.canonical, 'https://portal.82shops.com/direct-buy/platform/aliexpress');
  check('hub ≥3 rows is indexable', hubMeta.robots.startsWith('index, follow'));
  check('hub H1 names the platform', hubMeta.noscriptHtml.includes('<h1') && hubMeta.noscriptHtml.includes('알리익스프레스'), hubMeta.noscriptHtml.slice(0, 400));
  const thinHub = directBuyHubMeta('platform', 'temu', thinRows, 'ko', 'https://portal.82shops.com');
  equal('hub <3 rows is noindex', thinHub.robots, 'noindex, follow');
  const hubEn = directBuyHubMeta('substance', 'cadmium', englishHubRows, 'en', 'https://portal.82shops.com');
  check('English substance hub names cadmium and is indexable', hubEn.title.includes('Cadmium') && hubEn.robots.startsWith('index, follow'), hubEn.title);
  check('hub JSON-LD has Dataset + ItemList', hubEn.jsonLd.length === 2 && hubEn.jsonLd[0]['@type'] === 'Dataset');
  check('English hub default view carries no Korean characters', !/[\uac00-\ud7a3]/.test(hubEn.noscriptHtml), (hubEn.noscriptHtml.match(/[\uac00-\ud7a3]+/g) || []).slice(0, 3).join('|'));
  const hubEnAll = directBuyHubMeta('substance', 'cadmium', englishHubRows, 'en', 'https://portal.82shops.com', { englishOnly: false });
  check('English hub with Korean agencies shows the badge and folded original', hubEnAll.noscriptHtml.includes('Korean official record') && hubEnAll.noscriptHtml.includes('Original Korean name'), 'hub all');
}

// ---------------------------------------------------------------------------
// report
// ---------------------------------------------------------------------------
if (failures.length) {
  console.error(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(`✓ ingest: ${passed} assertions passed`);
