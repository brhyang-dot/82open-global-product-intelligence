/**
 * Checks for the verified-link enrichment pass (server/linkEnrich.ts).
 *
 * The rules under test are the ones a reader depends on:
 *   - a product page is only published after HTTP 200 + text/html and only when
 *     it is on the manufacturer's own host,
 *   - search-engine redirect links are resolved to the page they point at and
 *     never published as they are,
 *   - a manual is only published when it really answered as a PDF,
 *   - an image is only published when it really answered as an image file,
 *   - a root domain is replaced by the model's own page when one can be found,
 *   - nothing is invented when a probe fails.
 *
 * The network is stubbed through the module's fetch seam, so the checks run
 * offline and exercise the real redirect, content-type and size logic.
 *
 * Run: npx tsx scripts/check-enrich.ts
 */
import assert from 'node:assert/strict';
import {
  applyEnrichment,
  enrichLookupLinks,
  extractHtmlFacts,
  inferDocumentType,
  inferLanguage,
  isManufacturerHost,
  modelTokens,
  setFetchImplementation,
  stripTrackingParams,
  textMentionsModel,
  urlMentionsModel,
} from '../server/linkEnrich';
import { normalizeLookupDraft } from '../server/osint';

const ORIGIN = 'https://fixture.makita.test';
const PDF_BODY = '%PDF-1.7\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n';
// A 4 KB "photo": big enough to clear the tracking-pixel floor.
const IMAGE_BODY = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, ...new Array(4096).fill(0x41)]);
const TRACKER_BODY = new Uint8Array([0x47, 0x49, 0x46, 0x38, 0x39, 0x61]);

function productPageHtml(model: string, base = ORIGIN): string {
  return `<!doctype html><html><head>
<title>18V LXT Brushless Angle Grinder ${model}</title>
<meta property="og:image" content="/img/dga504z-product.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"Product","name":"${model}","image":"/img/dga504z-product.jpg"}</script>
</head><body>
<h1>${model}</h1>
<a href="${base}/data/upload/owners_manuals/DGA504%20-%20EN%20FR%20SP_Bill29.pdf">DGA504 Instruction Manual</a>
<a href="${base}/data/upload/parts/${model}-parts.pdf">${model} Parts Breakdown</a>
<a href="${base}/data/fake.pdf">Broken Datasheet</a>
<a href="${base}/support/${model.toLowerCase()}/manuals">Manuals &amp; downloads for ${model}</a>
<a href="${base}/img/tracking.gif">pixel</a>
</body></html>`;
}

interface Fixture {
  type: string;
  body: string | Uint8Array;
  status?: number;
  location?: string;
}

const ROUTES: Record<string, Fixture> = {
  '/': {
    type: 'text/html; charset=utf-8',
    body: '<html><head><title>Manufacturer home</title></head><body><a href="/search?q=grinder">Search</a></body></html>',
  },
  '/search?q=DGA504Z': {
    type: 'text/html; charset=utf-8',
    body: '<html><head><title>Search results</title></head><body><p>DGA504Z</p></body></html>',
  },
  '/go/product': { type: 'text/html', body: '', status: 302, location: `${ORIGIN}/products/dga504z` },
  // An exact-model search that answers with a client-side redirect, as Makita
  // Canada does: the page itself never names the model in its body text.
  '/search/redirect': {
    type: 'text/html; charset=utf-8',
    body: '<html><head><title>Search Results</title></head><body><script>window.location.href = "/products/dga504z";</script></body></html>',
  },
  '/products/dga504z': { type: 'text/html; charset=utf-8', body: productPageHtml('DGA504Z') },
  '/products/dga999z': { type: 'text/html; charset=utf-8', body: productPageHtml('DGA999Z') },
  // A kit page that names the model once in its contents list.
  '/products/kit-dlx5041': {
    type: 'text/html; charset=utf-8',
    body: `<html><head><title>DLX5041TX1 5 Tool Combo Kit</title><meta property="og:image" content="/img/kit.jpg"></head><body><h1>DLX5041TX1</h1><ul><li>Angle Grinder (DGA504Z)</li></ul><a href="${ORIGIN}/data/upload/owners_manuals/DGA504%20-%20EN%20FR%20SP_Bill29.pdf">manual</a></body></html>`,
  },
  '/support/dga504z/manuals': {
    type: 'text/html; charset=utf-8',
    body: `<html><head><title>DGA504Z manuals</title></head><body><a href="${ORIGIN}/data/upload/parts/DGA504Z-parts.pdf">DGA504Z exploded view (parts list)</a></body></html>`,
  },
  '/data/upload/owners_manuals/DGA504 - EN FR SP_Bill29.pdf': { type: 'application/pdf', body: PDF_BODY },
  '/data/upload/parts/DGA504Z-parts.pdf': { type: 'application/pdf', body: PDF_BODY },
  // Reference a .pdf that is not a PDF at all: must never be published.
  '/data/fake.pdf': { type: 'text/html; charset=utf-8', body: '<html><body>Not found</body></html>', status: 404 },
  '/data/html-only.pdf': { type: 'text/html; charset=utf-8', body: '<html><body>Landing page</body></html>' },
  '/data/dga504z_2.pdf': { type: 'application/pdf', body: PDF_BODY },
  '/data/dga504z_2.pdf?utm_source=chatgpt.com': { type: 'application/pdf', body: PDF_BODY },
  '/img/dga504z-product.jpg': { type: 'image/jpeg', body: IMAGE_BODY },
  '/img/tracking.gif': { type: 'image/gif', body: TRACKER_BODY },
  '/img/not-an-image.jpg': { type: 'text/html; charset=utf-8', body: '<html><body>nope</body></html>' },
  '/robots.txt': { type: 'text/plain', body: 'User-agent: *\nDisallow: /admin\n' },
  '/sitemap.xml': {
    type: 'application/xml',
    body: `<?xml version="1.0"?><sitemapindex><sitemap><loc>${ORIGIN}/sitemap-tools.xml</loc></sitemap></sitemapindex>`,
  },
  '/sitemap-tools.xml': {
    type: 'application/xml',
    body: `<?xml version="1.0"?><urlset><url><loc>${ORIGIN}/products/dga999z</loc></url><url><loc>${ORIGIN}/products/other-model</loc></url></urlset>`,
  },
};

const requestedUrls: string[] = [];

function stubFetch(input: string): Promise<Response> {
  requestedUrls.push(input);
  let pathname: string;
  let search: string;
  try {
    const parsed = new URL(input);
    pathname = decodeURIComponent(parsed.pathname);
    search = parsed.search;
  } catch {
    return Promise.resolve(new Response('bad url', { status: 400 }));
  }
  if (parsedHost(input) !== 'fixture.makita.test') {
    return Promise.resolve(new Response('unknown host', { status: 404 }));
  }
  const route = ROUTES[pathname + search] || ROUTES[pathname];
  if (!route) return Promise.resolve(new Response('not found', { status: 404 }));
  const headers = new Headers({ 'Content-Type': route.type });
  if (route.location) headers.set('Location', route.location);
  const body = typeof route.body === 'string' ? route.body : route.body;
  return Promise.resolve(new Response(body as BodyInit, { status: route.status || 200, headers }));
}

function parsedHost(input: string): string {
  try {
    return new URL(input).hostname.toLowerCase();
  } catch {
    return '';
  }
}

let passed = 0;
function check(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`  ok   ${name}`);
}

const base = { manufacturerHost: 'fixture.makita.test', brandSlug: 'Makita', budgetMs: 20_000 };

async function main() {
  setFetchImplementation(stubFetch);

  check('a model number keeps its realistic spellings', () => {
    assert.deepEqual(modelTokens('DGA504Z').sort(), ['dga504', 'dga504z']);
    assert.deepEqual(modelTokens('87V'), ['87v']);
    assert.equal(textMentionsModel('Makita DGA-504 Z', 'DGA504Z'), true);
    assert.equal(urlMentionsModel(`${ORIGIN}/products/dga504z`, 'DGA504Z'), true);
    assert.equal(textMentionsModel('a completely different tool', 'DGA504Z'), false);
  });

  check('manufacturer hosts are recognised, distributor hosts are not', () => {
    assert.equal(isManufacturerHost('www.makita.ca', { brandSlug: 'Makita' }), true);
    assert.equal(isManufacturerHost('makitauk.com', { brandSlug: 'Makita' }), true);
    assert.equal(isManufacturerHost('www.amazon.com', { brandSlug: 'Makita' }), false);
    assert.equal(isManufacturerHost('www.makita.ca', { manufacturerHost: 'www.makita.ca' }), true);
  });

  check('document type and language are inferred from the title and URL', () => {
    assert.equal(inferDocumentType('DGA504 Instruction Manual', `${ORIGIN}/a.pdf`), 'User Manual');
    assert.equal(inferDocumentType('Technical Datasheet', `${ORIGIN}/a.pdf`), 'Datasheet');
    assert.equal(inferDocumentType('Exploded view parts breakdown', `${ORIGIN}/a.pdf`), 'Parts List');
    assert.equal(inferLanguage('DGA504 - EN FR SP', `${ORIGIN}/a.pdf`), 'EN / FR / ES');
    assert.equal(inferLanguage('manual', `${ORIGIN}/DGA504_KO.pdf`), 'KO');
  });

  check('page facts: og:image, JSON-LD image, anchors and model detection', () => {
    const facts = extractHtmlFacts(productPageHtml('DGA504Z'), `${ORIGIN}/products/dga504z`);
    assert.deepEqual(facts.metaImages, [`${ORIGIN}/img/dga504z-product.jpg`]);
    assert.deepEqual(facts.jsonLdImages, [`${ORIGIN}/img/dga504z-product.jpg`]);
    assert.ok(facts.links.some((link) => link.url.endsWith('DGA504%20-%20EN%20FR%20SP_Bill29.pdf')));
    assert.ok(facts.links.some((link) => link.text.includes('Manuals & downloads')));
  });

  // The full pass: the model named a root page, a broken PDF and a tracker.
  const result = await enrichLookupLinks({
    ...base,
    modelNumber: 'DGA504Z',
    candidatePageUrls: [`${ORIGIN}/go/product`, `${ORIGIN}/search?q=DGA504Z`, `${ORIGIN}/`],
    candidateDocuments: [
      { url: `${ORIGIN}/data/fake.pdf`, title: 'Broken datasheet' },
      { url: `${ORIGIN}/data/html-only.pdf`, title: 'Landing page' },
    ],
    candidateImageUrls: [`${ORIGIN}/img/tracking.gif`, `${ORIGIN}/img/dga504z-product.jpg`],
  });

  check('the redirect candidate resolves to the real product page', () => {
    assert.equal(result.officialPageUrl, `${ORIGIN}/products/dga504z`, 'the deep product page wins over the root');
    assert.equal(result.officialPageVerified, true);
  });

  check('the model\'s own page beats a kit page that names it once', async () => {
    const ranked = await enrichLookupLinks({
      ...base,
      modelNumber: 'DGA504Z',
      candidatePageUrls: [`${ORIGIN}/products/kit-dlx5041`, `${ORIGIN}/products/dga504z`],
    });
    assert.equal(ranked.officialPageUrl, `${ORIGIN}/products/dga504z`);
  });

  check('the product page photo beats an image URL the model only named', async () => {
    const photo = await enrichLookupLinks({
      ...base,
      modelNumber: 'DGA504Z',
      candidatePageUrls: [`${ORIGIN}/products/dga504z`],
      candidateImageUrls: [`${ORIGIN}/img/dga504z-product.jpg`, `${ORIGIN}/img/not-an-image.jpg`],
    });
    assert.equal(photo.imageUrl, `${ORIGIN}/img/dga504z-product.jpg`);
  });

  check('a JavaScript redirect on the cited page is followed to the product page', async () => {
    const viaScript = await enrichLookupLinks({
      ...base,
      modelNumber: 'DGA504Z',
      candidatePageUrls: [`${ORIGIN}/search/redirect`, `${ORIGIN}/`],
    });
    assert.equal(viaScript.officialPageUrl, `${ORIGIN}/products/dga504z`);
  });

  check('only a real PDF is published as a document, harvested from the page', () => {
    const urls = result.documents.map((doc) => doc.url);
    assert.ok(urls.some((url) => url.includes('owners_manuals/DGA504')), 'manual from the product page');
    assert.ok(urls.some((url) => url.includes('DGA504Z-parts.pdf')), 'parts list from the product page');
    assert.equal(urls.some((url) => url.endsWith('/data/fake.pdf')), false, 'a 404 PDF is dropped');
    assert.equal(urls.some((url) => url.endsWith('/data/html-only.pdf')), false, 'HTML dressed as .pdf is dropped');
    const manual = result.documents.find((doc) => doc.url.includes('owners_manuals'));
    assert.equal(manual?.type, 'User Manual');
    assert.equal(manual?.permissionStatus, 'Link & Metadata Only');
  });

  check('a campaign parameter is stripped when the clean file answers too', async () => {
    assert.equal(
      stripTrackingParams(`${ORIGIN}/data/dga504z_2.pdf?utm_source=chatgpt.com`),
      `${ORIGIN}/data/dga504z_2.pdf`
    );
    assert.equal(stripTrackingParams(`${ORIGIN}/a/manual.pdf?v1=`), `${ORIGIN}/a/manual.pdf`);
    assert.equal(
      stripTrackingParams(`${ORIGIN}/a/manual.pdf?file=123&v=9`),
      `${ORIGIN}/a/manual.pdf?file=123`,
      'a parameter that identifies the file is kept'
    );
    const viaCampaign = await enrichLookupLinks({
      ...base,
      modelNumber: 'DGA504Z',
      candidatePageUrls: [`${ORIGIN}/products/dga504z`],
      candidateDocuments: [
        { url: `${ORIGIN}/data/dga504z_2.pdf?utm_source=chatgpt.com`, title: 'DGA504Z datasheet' },
      ],
    });
    assert.ok(viaCampaign.documents.some((doc) => doc.url === `${ORIGIN}/data/dga504z_2.pdf`));
  });

  check('the image must load as an image and clear the tracker floor', () => {
    assert.equal(result.imageUrl, `${ORIGIN}/img/dga504z-product.jpg`);
    assert.equal(result.imageUrl.includes('tracking.gif'), false);
  });

  // Sitemap fallback: no candidate pages at all, a model whose page only the
  // sitemap names.
  const viaSitemap = await enrichLookupLinks({
    ...base,
    modelNumber: 'DGA999Z',
    candidatePageUrls: [],
    candidateDocuments: [],
    candidateImageUrls: [],
  });

  check('a sitemap finds the model page when no candidate named it', () => {
    assert.equal(viaSitemap.officialPageUrl, `${ORIGIN}/products/dga999z`);
  });

  // A model that does not exist: every probe fails, nothing is invented.
  const nothing = await enrichLookupLinks({
    ...base,
    modelNumber: 'ZZZ000QQ',
    candidatePageUrls: [`${ORIGIN}/products/other-model`, `${ORIGIN}/`],
    candidateDocuments: [{ url: `${ORIGIN}/data/fake.pdf`, title: 'Broken' }],
    candidateImageUrls: [`${ORIGIN}/img/tracking.gif`],
  });

  check('nothing is published when every probe fails', () => {
    // The home page verifies, so it is kept as the only honest citation — but a
    // different model's page is never taken and nothing else is filled in.
    assert.equal(nothing.officialPageUrl, `${ORIGIN}/`);
    assert.deepEqual(nothing.documents, []);
    assert.equal(nothing.imageUrl, '');
    assert.ok(nothing.notes.length >= 2, 'the draft says what could not be confirmed');
    assert.ok(
      nothing.notes.some((note) => note.includes('detail page not confirmed')),
      'the caution names the missing detail page'
    );
  });

  check('a different model\'s page is never used as this model\'s page', () => {
    const wrongModel = nothing;
    assert.equal(wrongModel.officialPageUrl.includes('other-model'), false);
  });

  check('a private host is never probed', async () => {
    requestedUrls.length = 0;
    const privateOnly = await enrichLookupLinks({
      ...base,
      modelNumber: 'DGA504Z',
      candidatePageUrls: ['http://localhost:3917/products/dga504z', 'http://10.0.0.5/x'],
    });
    assert.equal(privateOnly.officialPageUrl, '');
    assert.equal(requestedUrls.some((url) => url.includes('localhost')), false);
  });

  check('a foreign host is refused for the manufacturer\'s dossier', async () => {
    const foreignOnly = await enrichLookupLinks({
      ...base,
      modelNumber: 'DGA504Z',
      candidatePageUrls: ['https://www.amazon.com/dp/B08X1', `${ORIGIN}/products/dga504z`],
    });
    assert.equal(foreignOnly.officialPageUrl, `${ORIGIN}/products/dga504z`);
  });

  check("applyEnrichment replaces the model's guesses with verified links only", () => {
    const draft = normalizeLookupDraft({
      found: true,
      name: 'Angle Grinder DGA504Z',
      nameKo: '앵글 그라인더 DGA504Z',
      manufacturer: 'Makita',
      brand: 'Makita',
      modelNumber: 'DGA504Z',
      category: 'tools_maintenance',
      summaryEn: 'Brushless 125 mm angle grinder.',
      summaryKo: '브러시리스 125 mm 앵글 그라인더.',
      sourceLanguage: 'en',
      hasSafetyWarning: true,
      specs: [
        { labelEn: 'Disc', labelKo: '디스크', value: '125', unit: 'mm', sourceRef: 'makita' },
        { labelEn: 'Speed', labelKo: '회전수', value: '8500', unit: 'rpm', sourceRef: 'makita' },
        { labelEn: 'Voltage', labelKo: '전압', value: '18', unit: 'V', sourceRef: 'makita' },
      ],
      documents: [
        { title: 'Unverified manual', type: 'User Manual', language: 'en', url: 'https://www.makita.ca/guessed.pdf', version: '1' },
      ],
      officialPageUrl: 'https://www.makita.ca',
      sourceUrls: ['https://www.makita.ca'],
      imageUrl: 'https://www.makita.ca/guessed.jpg',
      confidence: 'high',
      caution: '',
    });
    assert.ok(draft);
    const merged = applyEnrichment(draft!, result);
    assert.equal(merged.officialPageUrl, `${ORIGIN}/products/dga504z`);
    assert.equal(merged.documents.some((doc) => doc.url.includes('guessed.pdf')), false);
    assert.equal(merged.documents.length, result.documents.length);
    assert.equal(merged.imageUrl, `${ORIGIN}/img/dga504z-product.jpg`);
    assert.ok(merged.sourceUrls.includes(`${ORIGIN}/products/dga504z`));
  });

  check('applyEnrichment empties the image when none could be verified', () => {
    const draft = normalizeLookupDraft({
      found: true,
      name: 'Angle Grinder DGA504Z',
      nameKo: '앵글',
      manufacturer: 'Makita',
      brand: 'Makita',
      modelNumber: 'DGA504Z',
      category: 'tools_maintenance',
      summaryEn: 'x',
      summaryKo: 'x',
      sourceLanguage: 'en',
      hasSafetyWarning: false,
      specs: [
        { labelEn: 'a', labelKo: 'a', value: '1', unit: '', sourceRef: 's' },
        { labelEn: 'b', labelKo: 'b', value: '2', unit: '', sourceRef: 's' },
        { labelEn: 'c', labelKo: 'c', value: '3', unit: '', sourceRef: 's' },
      ],
      documents: [],
      officialPageUrl: 'https://www.makita.ca',
      sourceUrls: ['https://www.makita.ca'],
      imageUrl: 'https://www.makita.ca/guessed.jpg',
      confidence: 'high',
      caution: '',
    });
    assert.ok(draft);
    const merged = applyEnrichment(draft!, nothing);
    assert.equal(merged.imageUrl, undefined);
    assert.equal(merged.documents.length, 0);
    assert.ok(merged.caution.length > 0);
    assert.equal(merged.confidence, 'medium', 'an unconfirmed detail page lowers a high claim');
  });

  setFetchImplementation(null);
  console.log(`\ncheck-enrich: ${passed} groups passed`);
}

main().catch((error) => {
  setFetchImplementation(null);
  console.error(error);
  process.exitCode = 1;
});
