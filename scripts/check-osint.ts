/**
 * Unit checks for the "missing model" OSINT desk (server/osint.ts).
 *
 * These are the rules that keep a visitor-supplied registration honest:
 * drafts are normalised and capped, only public https/http sources survive,
 * the registration token cannot be forged or replayed after it expires, and a
 * generated id can never land on a reserved seed dossier.
 *
 * Run: GEMINI_API_KEY=local-test-key npx tsx scripts/check-osint.ts
 */
import assert from 'node:assert/strict';
import {
  DRAFT_TOKEN_TTL_MS,
  buildRecordFromDraft,
  cleanText,
  dossierIdFor,
  draftIsRegisterable,
  isPublicHttpUrl,
  normalizeLookupDraft,
  signDraftToken,
  verifyDraftToken,
} from '../server/osint';
import { SEED_PRODUCT_ID_SET } from '../src/data/seedProducts';

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ok   ${name}`);
}

const goodRaw = {
  found: true,
  name: 'Digital Multimeter 87V',
  nameKo: '디지털 멀티미터 87V',
  manufacturer: 'Fluke',
  brand: 'Fluke',
  modelNumber: '87V',
  category: 'electronics_instruments',
  summaryEn: 'Industrial true-RMS multimeter with 1000 V CAT III / 600 V CAT IV rating.',
  summaryKo: '1000V CAT III / 600V CAT IV 등급의 산업용 트루 RMS 멀티미터.',
  sourceLanguage: 'en',
  hasSafetyWarning: true,
  specs: [
    { labelEn: 'DC voltage', labelKo: 'DC 전압', value: '1000', unit: 'V', sourceRef: 'fluke.com datasheet' },
    { labelEn: 'AC voltage', labelKo: 'AC 전압', value: '1000', unit: 'V', sourceRef: 'fluke.com datasheet' },
    { labelEn: 'Resolution', labelKo: '분해능', value: '0.1', unit: 'mV', sourceRef: 'fluke.com datasheet' },
  ],
  documents: [
    {
      title: '87V Users Manual',
      type: 'User Manual',
      language: 'en',
      url: 'https://www.fluke.com/en-us/support/manuals/87v',
      version: 'Rev 3',
    },
    {
      title: 'Broken link',
      type: 'Datasheet',
      language: 'en',
      url: 'javascript:alert(1)',
      version: 'n/a',
    },
  ],
  officialPageUrl: 'https://www.fluke.com/en-us/product/87v',
  sourceUrls: ['https://www.fluke.com/en-us/product/87v', 'not-a-url'],
  caution: 'Regional part numbers may differ.',
  confidence: 'high',
};

check('cleanText strips control characters and caps length', () => {
  assert.equal(cleanText('  a\u0000b   c  ', 10), 'a b c');
  assert.equal(cleanText('x'.repeat(50), 8).length, 8);
  assert.equal(cleanText(undefined, 5), '');
});

check('isPublicHttpUrl accepts manufacturer pages only', () => {
  assert.equal(isPublicHttpUrl('https://www.fluke.com/en-us/product/87v'), true);
  assert.equal(isPublicHttpUrl('http://example.com/a'), true);
  assert.equal(isPublicHttpUrl('javascript:alert(1)'), false);
  assert.equal(isPublicHttpUrl('ftp://example.com/x'), false);
  assert.equal(isPublicHttpUrl('http://localhost:3000/x'), false);
  assert.equal(isPublicHttpUrl('http://192.168.0.4/x'), false);
  assert.equal(isPublicHttpUrl('https://user:pw@example.com/x'), false);
});

check('normalizeLookupDraft keeps sourced fields and drops unsafe URLs', () => {
  const draft = normalizeLookupDraft(goodRaw);
  assert.ok(draft);
  assert.equal(draft!.modelNumber, '87V');
  assert.equal(draft!.category, 'electronics_instruments');
  assert.equal(draft!.specs.length, 3);
  assert.equal(draft!.documents.length, 1, 'the javascript: document is dropped');
  assert.deepEqual(draft!.sourceUrls, ['https://www.fluke.com/en-us/product/87v']);
  assert.equal(draft!.documents[0].permissionStatus, 'Link & Metadata Only');
});

check('normalizeLookupDraft refuses drafts without an identity', () => {
  assert.equal(normalizeLookupDraft({ ...goodRaw, modelNumber: '' }), null);
  assert.equal(normalizeLookupDraft({ ...goodRaw, manufacturer: '' }), null);
  assert.equal(normalizeLookupDraft({ ...goodRaw, category: 'other' }), null);
  assert.equal(normalizeLookupDraft(null), null);
  assert.equal(normalizeLookupDraft([]), null);
});

check('normalizeLookupDraft falls back to the first source when officialPageUrl is unusable', () => {
  const draft = normalizeLookupDraft({
    ...goodRaw,
    officialPageUrl: 'chrome-extension://abc/page',
    sourceUrls: ['https://www.fluke.com/en-us/product/87v'],
  });
  assert.ok(draft);
  assert.equal(draft!.officialPageUrl, 'https://www.fluke.com/en-us/product/87v');
});

check('search-engine redirect links are refused as official sources', () => {
  assert.equal(
    isPublicHttpUrl('https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGq5SLlBye'),
    false
  );
  assert.equal(isPublicHttpUrl('https://www.google.com/url?q=https://www.fluke.com/87v'), false);
  assert.equal(isPublicHttpUrl('https://www.fluke.com/en-us/product/87v'), true);

  const redirectOnly = normalizeLookupDraft({
    ...goodRaw,
    officialPageUrl: 'https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGq5SLlBye',
    sourceUrls: ['https://vertexaisearch.cloud.google.com/grounding-api-redirect/AUZIYQGq5SLlBye'],
  });
  assert.ok(redirectOnly, 'the preview survives, only the URL is dropped');
  assert.equal(redirectOnly!.officialPageUrl, '');
  assert.deepEqual(redirectOnly!.sourceUrls, []);
  assert.equal(draftIsRegisterable(redirectOnly!), false, 'and it cannot be published');
});

check('draftIsRegisterable needs an official URL and at least three specs', () => {
  const draft = normalizeLookupDraft(goodRaw);
  assert.ok(draft);
  assert.equal(draftIsRegisterable(draft!), true);
  assert.equal(draftIsRegisterable({ ...draft!, specs: draft!.specs.slice(0, 2) }), false);
  assert.equal(draftIsRegisterable({ ...draft!, officialPageUrl: '' }), false);
});

check('a unit already written into the value is not repeated', () => {
  const draft = normalizeLookupDraft({
    ...goodRaw,
    specs: [
      { labelEn: 'Wheel diameter', labelKo: '연삭 휠 직경', value: '5" (125 mm)', unit: 'mm', sourceRef: 'makita.ca' },
      { labelEn: 'No load speed', labelKo: '무부하 회전수', value: '8,500', unit: 'RPM', sourceRef: 'makita.ca' },
      { labelEn: 'Voltage', labelKo: '전압', value: '18', unit: 'V', sourceRef: 'makita.ca' },
    ],
  });
  assert.ok(draft);
  const [wheel, speed, voltage] = draft!.specs;
  assert.equal(wheel.unit, '', 'mm is already inside the value');
  assert.equal(speed.unit, 'RPM', 'a bare number keeps its unit');
  assert.equal(voltage.unit, 'V');
});

check('dossierIdFor yields a readable, non-seed id', () => {
  const draft = normalizeLookupDraft(goodRaw);
  assert.ok(draft);
  const id = dossierIdFor(draft!);
  assert.match(id, /^[a-z0-9][a-z0-9-]*$/);
  assert.equal(SEED_PRODUCT_ID_SET.has(id), false);
  for (const seed of SEED_PRODUCT_ID_SET) {
    assert.notEqual(dossierIdFor({ ...draft!, manufacturer: seed, modelNumber: '' }), seed);
  }
  const firstSeed = Array.from(SEED_PRODUCT_ID_SET)[0];
  const [seedMaker, ...rest] = firstSeed.split('-');
  const collide = dossierIdFor({ ...draft!, manufacturer: seedMaker, modelNumber: rest.join('-') });
  assert.notEqual(collide, firstSeed, 'a seed id is never produced');
});

check('draft token round-trips and cannot be forged', () => {
  const draft = normalizeLookupDraft(goodRaw);
  assert.ok(draft);
  const token = signDraftToken('fluke 87v', draft!);
  assert.ok(token);
  const verified = verifyDraftToken(token);
  assert.equal(verified.ok, true);
  if (verified.ok) {
    assert.equal(verified.query, 'fluke 87v');
    assert.equal(verified.draft.modelNumber, '87V');
  }

  const [body, signature] = String(token).split('.');
  const tampered = `${body}.${signature.slice(0, -2)}aa`;
  const bad = verifyDraftToken(tampered);
  assert.equal(bad.ok, false);
  if (!bad.ok) assert.equal(bad.reason, 'invalid');

  const forged = Buffer.from(
    JSON.stringify({ v: 1, exp: Date.now() + 1000, query: 'x', draft: { ...draft, name: 'forged' } })
  ).toString('base64url');
  const forgedCheck = verifyDraftToken(`${forged}.${signature}`);
  assert.equal(forgedCheck.ok, false);

  assert.equal(verifyDraftToken('not-a-token').ok, false);
  assert.equal(verifyDraftToken(undefined).ok, false);
});

check('an expired draft token is refused', () => {
  const draft = normalizeLookupDraft(goodRaw);
  assert.ok(draft);
  const token = signDraftToken('fluke 87v', draft!);
  const realNow = Date.now;
  try {
    Date.now = () => realNow() + DRAFT_TOKEN_TTL_MS + 5000;
    const verified = verifyDraftToken(token);
    assert.equal(verified.ok, false);
    if (!verified.ok) assert.equal(verified.reason, 'expired');
  } finally {
    Date.now = realNow;
  }
});

check('an image survives only as a public URL, with attribution, into the record', () => {
  const withImage = normalizeLookupDraft({ ...goodRaw, imageUrl: 'https://www.fluke.com/img/87v.png' });
  assert.ok(withImage);
  assert.equal(withImage!.imageUrl, 'https://www.fluke.com/img/87v.png');
  assert.ok(withImage!.imageAttribution);
  const record = buildRecordFromDraft(withImage!, 'fluke-87v-image').fields;
  assert.equal(record.imageUrl, 'https://www.fluke.com/img/87v.png');

  const inline = normalizeLookupDraft({ ...goodRaw, imageUrl: 'data:image/png;base64,AAAA' });
  assert.ok(inline);
  assert.equal(inline!.imageUrl, undefined, 'an inline data URI is not an official image');
  const bare = buildRecordFromDraft(inline!, 'fluke-87v-noimage').fields;
  assert.equal(bare.imageUrl, undefined);
});

check('a registered record is published as an unverified AI draft in dossier shape', () => {
  const draft = normalizeLookupDraft(goodRaw);
  assert.ok(draft);
  const record = buildRecordFromDraft(draft!, 'fluke-87v').fields;
  assert.equal(record.id, 'fluke-87v');
  assert.equal(record.infoStatus, 'unverified');
  assert.equal(record.contributorId, 'ai-osint-desk');
  assert.notEqual(record.contributorId as string, 'seed-curator');
  assert.equal((record.aiTranslationMeta as { reviewStatus: string }).reviewStatus, 'unreviewed_ai_draft');
  assert.equal(record.officialPageUrl, 'https://www.fluke.com/en-us/product/87v');
  assert.ok(Array.isArray(record.specs) && (record.specs as unknown[]).length === 3);
  assert.equal(typeof record.createdAt, 'string');
});

console.log(`\ncheck-osint: ${passed} groups passed`);
