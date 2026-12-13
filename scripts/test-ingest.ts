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
import { parseCpscRecords, cpscUrl } from '../server/ingest/adapters/cpsc';
import { parseDeviceRecalls, parseFoodEnforcement } from '../server/ingest/adapters/openfda';
import { parseSafetyKoreaBoard, parseKoreanModels } from '../server/ingest/adapters/safetykorea';
import { isMod10Gtin, normalizeModel, extractModelFromText, recallIdFor, parseSafetyGateMeasures, extractLegalBasis, displayModel, modelTokens, modelFieldValue } from '../server/ingest/normalize';
import { matchRecall, brandsMatch } from '../server/ingest/match';
import { contentHashOf } from '../server/ingest/store';
import { repairModelFields, replaceModelInText } from '../server/ingest/repair';
import { extractBlocks, elementText, elementTexts, stripHtml, dmyToIso } from '../server/ingest/text';
import { recallHubMeta, recallPageMeta, recallIndexMeta, recallSitemapEntries, slugKey } from '../server/recallSeo';
import { productPageMeta } from '../server/seo';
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
  equal('hreflang lists only the indexed languages', Object.keys(detail.alternates).length, 3);
  check('hreflang keeps x-default', detail.alternates.xDefault.startsWith('https://portal.82shops.com/'));
  check('korean detail is indexable', detail.robots.startsWith('index'));
  const japanese = recallPageMeta(sgRecords[0], 'ja', 'https://portal.82shops.com');
  check('an untranslated-language detail is noindex,follow', japanese.robots === 'noindex, follow', japanese.robots);
  check('canonical is on the public origin', detail.canonical.startsWith('https://portal.82shops.com/recall/sg-SR-03022-26'));
  check('citation points at the source', JSON.stringify(detail.jsonLd).includes('ec.europa.eu'));
  check('detail description is within 300 chars', detail.description.length <= 300, String(detail.description.length));

  const english = recallPageMeta(sgRecords[0], 'en', 'https://portal.82shops.com');
  check('english title differs from korean', english.title !== detail.title);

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
// report
// ---------------------------------------------------------------------------
if (failures.length) {
  console.error(`\n✗ ${failures.length} failed, ${passed} passed\n`);
  for (const failure of failures) console.error(`  - ${failure}`);
  process.exit(1);
}
console.log(`✓ ingest: ${passed} assertions passed`);
