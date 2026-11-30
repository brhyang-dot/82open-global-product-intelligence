/**
 * Server-side SEO rendering.
 *
 * The SPA shell cannot describe individual products to crawlers, so every
 * crawlable route is answered with the shell plus route-specific tags injected
 * from here: title, description, canonical, hreflang, Open Graph/Twitter cards
 * and schema.org JSON-LD. `noscript` carries the same facts as readable HTML so
 * link previews and non-JS crawlers still see the product.
 */
import type { ProductDossier, UILanguage } from '../src/types';
import {
  CONTACT_EMAIL,
  LICENCE_NAME,
  LICENCE_SCOPE_EN,
  LICENCE_SCOPE_KO,
  LICENCE_URL,
  SITE_NAME,
  SITE_ORIGIN,
} from '../src/data/siteConfig';

export interface Alternates {
  ko: string;
  en: string;
  xDefault: string;
}

export interface PageMeta {
  lang: UILanguage;
  title: string;
  description: string;
  canonical: string;
  alternates: Alternates;
  robots: string;
  ogType: 'website' | 'article';
  image?: string;
  jsonLd: Array<Record<string, unknown>>;
  noscriptHtml: string;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeXml(value: string): string {
  return escapeHtml(value);
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

export function isMod10ValidGtin(gtin: string): boolean {
  const digits = gtin.replace(/\D/g, '');
  if (![8, 12, 13, 14].includes(digits.length)) return false;
  const nums = digits.split('').map(Number);
  const check = nums.pop() as number;
  let sum = 0;
  nums.reverse().forEach((n, i) => {
    sum += n * (i % 2 === 0 ? 3 : 1);
  });
  return (10 - (sum % 10)) % 10 === check;
}

const CATEGORY_LABEL: Record<ProductDossier['category'], { ko: string; en: string }> = {
  industrial_components: { ko: '산업용 부품·장비', en: 'Industrial components' },
  electronics_instruments: { ko: '전자·계측 장비', en: 'Electronics & instruments' },
  tools_maintenance: { ko: '공구·설치·유지관리', en: 'Tools & maintenance' },
  repair_parts: { ko: '수리·교체 부품', en: 'Repair & replacement parts' },
  it_digital: { ko: 'IT·디지털', en: 'IT & digital' },
  home_appliance: { ko: '생활·가전', en: 'Home & appliances' },
};

function absolute(origin: string, pathOrUrl: string | undefined): string | undefined {
  if (!pathOrUrl) return undefined;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${origin}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

function alternatesFor(origin: string, koPath: string, enPath: string): Alternates {
  return {
    ko: `${origin}${koPath}`,
    en: `${origin}${enPath}`,
    xDefault: `${origin}${koPath}`,
  };
}

/** Metadata for a product dossier at /p/:id (ko) or /en/p/:id (en). */
export function productPageMeta(
  product: ProductDossier,
  lang: UILanguage,
  origin: string
): PageMeta {
  const koPath = `/p/${encodeURIComponent(product.id)}`;
  const enPath = `/en/p/${encodeURIComponent(product.id)}`;
  const canonical = `${origin}${lang === 'en' ? enPath : koPath}`;
  const localizedName = lang === 'en' ? product.name : product.nameKo;
  const summary = lang === 'en' ? product.summaryEn : product.summaryKo;
  const docCount = product.documents.length;

  const title = clip(
    lang === 'en'
      ? `${localizedName} · ${product.modelNumber} specs, manuals & compatibility | 82SHOPS`
      : `${localizedName} · ${product.modelNumber} 사양·매뉴얼·호환 정보 | 82SHOPS`,
    110
  );

  const description = clip(
    lang === 'en'
      ? `${product.manufacturer} ${product.modelNumber} — open product dossier: ${docCount} official document links, verified specifications, compatible models and error codes. Free, no sign-in, no ads. ${summary}`
      : `${product.manufacturer} ${product.modelNumber} 공개 제품 도감: 공식 문서 링크 ${docCount}건, 검증된 사양, 호환 모델, 오류 코드. 회원가입·광고 없이 무료 열람. ${summary}`,
    300
  );

  const specs = product.specs
    .slice(0, 8)
    .map(
      (s) =>
        `<li><strong>${escapeHtml(lang === 'en' ? s.labelEn : s.labelKo)}</strong>: ${escapeHtml(
          `${s.value}${s.unit ? ` ${s.unit}` : ''}`
        )}</li>`
    )
    .join('');

  const documentLinks = product.documents
    .map(
      (d) =>
        `<li><a href="${escapeHtml(d.url)}" rel="nofollow noopener" target="_blank">${escapeHtml(
          `${d.title} (${d.language}, ${d.version})`
        )}</a></li>`
    )
    .join('');

  const noscriptHtml = `
    <div style="max-width:820px;margin:0 auto;padding:32px 20px;font-family:system-ui,-apple-system,'Noto Sans KR',sans-serif;line-height:1.65;color:#0f172a">
      <p style="font-size:12px;color:#475569;margin:0 0 6px">${escapeHtml(SITE_NAME)} · ${escapeHtml(
        lang === 'en' ? 'Open, ad-free public reference' : '무료 공익 참조 자료 · 광고 없음'
      )}</p>
      <h1 style="font-size:26px;margin:0 0 6px">${escapeHtml(localizedName)}</h1>
      <p style="font-family:ui-monospace,monospace;margin:0 0 4px">${escapeHtml(
        product.manufacturer
      )} · ${escapeHtml(product.modelNumber)}${
        product.gtin ? ` · GTIN ${escapeHtml(product.gtin)}` : ''
      }</p>
      <p>${escapeHtml(summary)}</p>
      <h2 style="font-size:17px;margin-top:24px">${escapeHtml(
        lang === 'en' ? 'Recorded specifications' : '등록된 기술 사양'
      )}</h2>
      <ul>${specs}</ul>
      <h2 style="font-size:17px;margin-top:24px">${escapeHtml(
        lang === 'en' ? 'Official document links' : '공식 문서 원문 링크'
      )}</h2>
      <ul>${documentLinks || `<li>${escapeHtml(lang === 'en' ? 'None recorded yet.' : '등록된 문서가 없습니다.')}</li>`}</ul>
      <p style="font-size:12px;color:#475569">${escapeHtml(
        lang === 'en' ? LICENCE_SCOPE_EN : LICENCE_SCOPE_KO
      )}</p>
      <p style="font-size:12px;color:#475569">${
        lang === 'en'
          ? `Contact: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> · <a href="/en/rights">Copyright &amp; takedown</a>`
          : `문의: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> · <a href="/rights">저작권·정정 신고</a>`
      }</p>
      <p><a href="${escapeHtml(lang === 'en' ? '/en' : '/')}">${
        lang === 'en' ? 'Browse the full catalog' : '전체 제품 도감 보기'
      }</a></p>
    </div>`;

  const gtinValue = product.gtin && isMod10ValidGtin(product.gtin) ? product.gtin : undefined;
  const gtinKey = gtinValue
    ? gtinValue.replace(/\D/g, '').length === 14
      ? 'gtin14'
      : gtinValue.replace(/\D/g, '').length === 12
      ? 'gtin12'
      : gtinValue.replace(/\D/g, '').length === 8
      ? 'gtin8'
      : 'gtin13'
    : null;

  const productLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${canonical}#product`,
    name: localizedName,
    alternateName: lang === 'en' ? product.nameKo : product.name,
    description: clip(summary, 500),
    url: canonical,
    image: absolute(origin, product.imageUrl) ? [absolute(origin, product.imageUrl)] : undefined,
    brand: { '@type': 'Brand', name: product.brand },
    manufacturer: { '@type': 'Organization', name: product.manufacturer },
    sku: product.modelNumber,
    mpn: product.modelNumber,
    category: CATEGORY_LABEL[product.category][lang],
    isAccessibleForFree: true,
    sameAs: product.officialPageUrl ? [product.officialPageUrl] : undefined,
    citation: product.documents.map((d) => d.url).slice(0, 12),
  };
  if (gtinValue && gtinKey) productLd[gtinKey] = gtinValue;

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: lang === 'en' ? 'Catalog' : '제품 도감',
        item: `${origin}${lang === 'en' ? '/en' : '/'}`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: CATEGORY_LABEL[product.category][lang],
        item: `${origin}${lang === 'en' ? '/en' : '/'}?q=${encodeURIComponent(product.category)}`,
      },
      { '@type': 'ListItem', position: 3, name: localizedName, item: canonical },
    ],
  };

  return {
    lang,
    title,
    description,
    canonical,
    alternates: alternatesFor(origin, koPath, enPath),
    robots: 'index, follow, max-image-preview:large',
    ogType: 'article',
    image: absolute(origin, product.imageUrl),
    jsonLd: [productLd, breadcrumbLd],
    noscriptHtml,
  };
}

const VIEW_COPY: Record<
  string,
  { ko: { title: string; description: string }; en: { title: string; description: string } }
> = {
  catalog: {
    ko: {
      title: '82SHOPS — 세계의 제품 지식, 누구나 자기 언어로',
      description:
        '제조사에 종속되지 않은 공익형 제품 지식망. 모델번호·GTIN으로 공식 사양, 원문 매뉴얼 링크, 호환 모델, 다국어 요약을 회원가입·광고 없이 무료로 확인하세요. 메타데이터는 CC BY-SA 4.0으로 공개됩니다.',
    },
    en: {
      title: '82SHOPS — Open Global Product Intelligence',
      description:
        'An independent, ad-free product knowledge layer. Look up official specifications, manual links, compatible models and multilingual summaries by model number or GTIN — free, no sign-in. Metadata is published under CC BY-SA 4.0.',
    },
  },
  submit: {
    ko: {
      title: '자료 제출 — 공식 출처로 제품 도감 만들기 | 82SHOPS',
      description:
        '제품 공식 URL, 사양서 텍스트, PDF를 올리면 AI가 초안을 만들고 출처·확인일과 함께 등록됩니다. 게시된 도감은 누구나 무료로 열람하고 QR로 공유할 수 있습니다.',
    },
    en: {
      title: 'Submit a Source — Build a Product Dossier | 82SHOPS',
      description:
        'Paste an official product URL, spec text or PDF datasheet. AI drafts the record, you review it, and it is published with its source and verification date for anyone to read and share by QR.',
    },
  },
  compare: {
    ko: {
      title: '모델 비교 — 사양·호환·출처 나란히 보기 | 82SHOPS',
      description:
        '최대 3개 모델의 기술 사양, 출처, 호환 관계를 나란히 비교합니다. 모든 비교는 공개된 원문 출처 링크와 함께 제공됩니다.',
    },
    en: {
      title: 'Compare Models Side by Side | 82SHOPS',
      description:
        'Compare up to three models across specifications, provenance and compatibility, with links to the original sources for every value.',
    },
  },
  methodology: {
    ko: {
      title: '검증 원칙 — 등록됨 ≠ 검증됨 | 82SHOPS',
      description:
        '82SHOPS가 제품 정보를 수집·검증·표기하는 원칙: 1차 출처 우선, 확인일 표기, AI 초안 구분, 광고·유료 노출 없음, 원문 저작권 존중.',
    },
    en: {
      title: 'Verification Methodology — Registered is not Verified | 82SHOPS',
      description:
        'How 82SHOPS collects, verifies and labels product data: primary sources first, explicit verification dates, AI drafts marked as drafts, no ads or paid placement, manufacturer copyright respected.',
    },
  },
  knowledge: {
    ko: {
      title: 'Knowledge Base — 제품 OSINT·정품 검증 가이드 | 82SHOPS',
      description:
        '모델번호·지역 SKU·GTIN 교차 검증, GS1 Mod-10 체크 디지트 검사기, 정품 판별, 원문 출처 확인 방법을 정리한 무료 교육 자료.',
    },
    en: {
      title: 'Knowledge Base — Product OSINT & GTIN Verification | 82SHOPS',
      description:
        'Free guides on identifier triangulation, GS1 Mod-10 check-digit validation, counterfeit checks and primary-source research for product data.',
    },
  },
  privacy: {
    ko: {
      title: '개인정보 처리방침 | 82SHOPS',
      description:
        '회원가입 없이 열람할 수 있으며, 계정은 저장·기여 시에만 선택적으로 사용됩니다. 수집 항목, 보관, 제3자(Google Firebase·Gemini·GA4), 광고 미사용을 안내합니다.',
    },
    en: {
      title: 'Privacy Policy | 82SHOPS',
      description:
        'No account is required to read anything. This policy explains what is stored when you optionally sign in, how AI requests are processed, which processors are used, and that no advertising or data sale takes place.',
    },
  },
  terms: {
    ko: {
      title: '이용약관 | 82SHOPS',
      description:
        '무료·비상업 공익 서비스의 이용 조건, 콘텐츠 라이선스(CC BY-SA 4.0 메타데이터 / 제조사 원문 저작권), 금지 행위, 보증의 한계를 안내합니다.',
    },
    en: {
      title: 'Terms of Use | 82SHOPS',
      description:
        'Terms for this free, non-commercial public-interest service: content licensing, acceptable use, absence of warranty, and how corrections are handled.',
    },
  },
  rights: {
    ko: {
      title: '저작권·정정·권리침해 신고 | 82SHOPS',
      description:
        '제조사·권리자를 위한 안내: 원문 매뉴얼은 링크만 제공하며 복제하지 않습니다. 삭제·정정 요청은 sockopower@gmail.com으로 접수하며 처리 절차와 기한을 안내합니다.',
    },
    en: {
      title: 'Copyright, Corrections & Takedown Requests | 82SHOPS',
      description:
        'For manufacturers and rights holders: manuals are linked, never copied. Request a correction or removal at sockopower@gmail.com; process and response times are described here.',
    },
  },
  admin: {
    ko: {
      title: '관리자 검토 콘솔 | 82SHOPS',
      description: '오류 제보와 소유권 신청을 처리하는 관리자 전용 화면입니다.',
    },
    en: {
      title: 'Maintenance Console | 82SHOPS',
      description: 'Administrator-only console for resolving error reports and ownership claims.',
    },
  },
};

/** Metadata for a static view (catalog, submit, legal pages, ...). */
export function viewPageMeta(
  view: string,
  lang: UILanguage,
  origin: string,
  extra?: { productCount?: number }
): PageMeta {
  const copy = VIEW_COPY[view] || VIEW_COPY.catalog;
  const text = copy[lang];
  const prefixed = (path: string) => `${lang === 'en' ? '/en' : ''}${path}`;
  const canonical = view === 'catalog' ? `${origin}${lang === 'en' ? '/en' : '/'}` : `${origin}${prefixed(`/${view}`)}`;

  const jsonLd: Array<Record<string, unknown>> = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      url: `${origin}/`,
      name: SITE_NAME,
      inLanguage: ['ko-KR', 'en-US'],
      isAccessibleForFree: true,
      license: LICENCE_URL,
      potentialAction: {
        '@type': 'SearchAction',
        target: `${origin}/?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: '82SHOPS',
      url: `${origin}/`,
      logo: `${origin}/favicon.png`,
      email: CONTACT_EMAIL,
      contactPoint: [
        {
          '@type': 'ContactPoint',
          email: CONTACT_EMAIL,
          contactType: lang === 'en' ? 'copyright, correction and data inquiries' : '저작권·정정·데이터 문의',
          availableLanguage: ['ko', 'en'],
        },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': view === 'catalog' ? 'CollectionPage' : 'WebPage',
      '@id': `${canonical}#webpage`,
      url: canonical,
      name: text.title,
      description: text.description,
      inLanguage: lang === 'en' ? 'en' : 'ko',
      isAccessibleForFree: true,
      license: LICENCE_URL,
      isPartOf: { '@id': `${origin}/#website` },
    },
  ];

  if (view === 'catalog' && typeof extra?.productCount === 'number') {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: lang === 'en' ? 'Product dossiers' : '제품 도감 목록',
      numberOfItems: extra.productCount,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
    });
  }

  const principle = lang === 'en' ? LICENCE_SCOPE_EN : LICENCE_SCOPE_KO;
  const noscriptHtml = `
    <div style="max-width:760px;margin:0 auto;padding:32px 20px;font-family:system-ui,-apple-system,'Noto Sans KR',sans-serif;line-height:1.65">
      <h1 style="font-size:24px;margin:0 0 8px">${escapeHtml(text.title)}</h1>
      <p>${escapeHtml(text.description)}</p>
      <p style="font-size:12px;color:#475569">${escapeHtml(principle)}</p>
      <p style="font-size:12px;color:#475569">${
        lang === 'en'
          ? `Contact: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`
          : `문의: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a>`
      }</p>
    </div>`;

  return {
    lang,
    title: text.title,
    description: text.description,
    canonical,
    alternates: {
      ko: `${origin}${view === 'catalog' ? '/' : `/${view}`}`,
      en: `${origin}${view === 'catalog' ? '/en' : `/en/${view}`}`,
      xDefault: `${origin}${view === 'catalog' ? '/' : `/${view}`}`,
    },
    robots: view === 'admin' ? 'noindex, nofollow' : 'index, follow, max-image-preview:large',
    ogType: 'website',
    jsonLd,
    noscriptHtml,
  };
}

/** Build the `<head>` block that replaces the shell's SEO marker. */
export function renderHeadTags(meta: PageMeta, origin: string): string {
  const json = JSON.stringify(meta.jsonLd)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');

  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="robots" content="${escapeHtml(meta.robots)}" />`,
    `<meta name="rights" content="${escapeHtml(
      `Metadata &amp; summaries ${LICENCE_NAME}; original manuals remain with their manufacturers.`
    )}" />`,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`,
    `<link rel="license" href="${escapeHtml(LICENCE_URL)}" />`,
    `<link rel="alternate" hreflang="ko" href="${escapeHtml(meta.alternates.ko)}" />`,
    `<link rel="alternate" hreflang="en" href="${escapeHtml(meta.alternates.en)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(meta.alternates.xDefault)}" />`,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:site_name" content="${escapeHtml('82SHOPS Open Global Product Intelligence')}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:locale" content="${meta.lang === 'en' ? 'en_US' : 'ko_KR'}" />`,
    meta.image ? `<meta property="og:image" content="${escapeHtml(meta.image)}" />` : '',
    `<meta name="twitter:card" content="summary" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    meta.image ? `<meta name="twitter:image" content="${escapeHtml(meta.image)}" />` : '',
    `<script type="application/ld+json">${json}</script>`,
  ].filter(Boolean);

  return tags.join('\n    ');
}

const SEO_BLOCK = /<!--\s*SEO:START\s*-->[\s\S]*?<!--\s*SEO:END\s*-->/;
const FALLBACK_MARKER = '<!--APPFALLBACK-->';

/** Replace the shell's SEO block, language and noscript fallback. */
export function injectIntoTemplate(template: string, meta: PageMeta, origin: string): string {
  const head = renderHeadTags(meta, origin);
  let html = template;

  if (SEO_BLOCK.test(html)) {
    html = html.replace(SEO_BLOCK, `<!--SEO:START-->\n    ${head}\n    <!--SEO:END-->`);
  } else {
    // Shell without markers (an older build): drop its own SEO tags first so the
    // page never carries two titles or two canonical links.
    html = html
      .replace(/<title>[\s\S]*?<\/title>/i, '')
      .replace(/<meta\s+name="(title|description|robots|rights)"[^>]*>/gi, '')
      .replace(/<link\s+rel="(canonical|license)"[^>]*>/gi, '')
      .replace(/<link\s+rel="alternate"\s+hreflang="[^"]*"[^>]*>/gi, '')
      .replace(/<meta\s+property="og:[^"]*"[^>]*>/gi, '')
      .replace(/<meta\s+name="twitter:[^"]*"[^>]*>/gi, '')
      .replace(/<script\s+type="application\/ld\+json">[\s\S]*?<\/script>/gi, '')
      .replace('</head>', `    ${head}\n  </head>`);
  }

  html = html.replace(/<html lang="[^"]*">/, `<html lang="${meta.lang === 'en' ? 'en' : 'ko'}">`);

  if (html.includes(FALLBACK_MARKER)) {
    html = html.replace(FALLBACK_MARKER, meta.noscriptHtml);
  }

  return html;
}

/** Absolute URL of a route on the canonical origin. */
export function absoluteUrl(origin: string, pathOrUrl: string): string {
  return absolute(origin, pathOrUrl) || `${origin}/`;
}

export { SITE_ORIGIN, escapeXml };

/** Dynamic sitemap: every crawlable path for seeds + public Firestore records. */
export function buildSitemap(
  products: ProductDossier[],
  origin: string,
  options: { baseUrl?: string } = {}
): string {
  const today = new Date().toISOString().split('T')[0];
  const base = options.baseUrl || origin;

  const staticPaths = [
    { path: '/', changefreq: 'daily', priority: '1.0' },
    { path: '/submit', changefreq: 'weekly', priority: '0.7' },
    { path: '/compare', changefreq: 'weekly', priority: '0.5' },
    { path: '/methodology', changefreq: 'monthly', priority: '0.7' },
    { path: '/knowledge', changefreq: 'monthly', priority: '0.8' },
    { path: '/rights', changefreq: 'monthly', priority: '0.6' },
    { path: '/privacy', changefreq: 'yearly', priority: '0.3' },
    { path: '/terms', changefreq: 'yearly', priority: '0.3' },
  ];

  const entries: string[] = [];

  for (const item of staticPaths) {
    const enPath = item.path === '/' ? '/en' : `/en${item.path}`;
    entries.push(
      `  <url>
    <loc>${escapeXml(`${base}${item.path}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${item.priority}</priority>
    <xhtml:link rel="alternate" hreflang="ko" href="${escapeXml(`${base}${item.path}`)}" />
    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(`${base}${enPath}`)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${base}${item.path}`)}" />
  </url>`
    );
    entries.push(
      `  <url>
    <loc>${escapeXml(`${base}${enPath}`)}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>${item.changefreq}</changefreq>
    <priority>${(Number(item.priority) - 0.1 > 0 ? Number(item.priority) - 0.1 : 0.1).toFixed(1)}</priority>
    <xhtml:link rel="alternate" hreflang="ko" href="${escapeXml(`${base}${item.path}`)}" />
    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(`${base}${enPath}`)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(`${base}${item.path}`)}" />
  </url>`
    );
  }

  for (const product of products) {
    const id = encodeURIComponent(product.id);
    const lastmod = (product.lastVerifiedDate || today).slice(0, 10);
    const ko = `${base}/p/${id}`;
    const en = `${base}/en/p/${id}`;
    for (const loc of [ko, en]) {
      entries.push(
        `  <url>
    <loc>${escapeXml(loc)}</loc>
    <lastmod>${escapeXml(lastmod)}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>0.9</priority>
    <xhtml:link rel="alternate" hreflang="ko" href="${escapeXml(ko)}" />
    <xhtml:link rel="alternate" hreflang="en" href="${escapeXml(en)}" />
    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(ko)}" />
  </url>`
      );
    }
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>`;
}

export function buildRobots(origin: string): string {
  return `# 82SHOPS Open Global Product Intelligence — public-interest product knowledge
# Free to read without an account. Metadata CC BY-SA 4.0; manuals belong to their manufacturers.

User-agent: *
Allow: /
Disallow: /assets/aistudio/
Disallow: /admin
Disallow: /api/

Sitemap: ${origin}/sitemap.xml
`;
}

/** Static 404 page with a real HTTP 404 status. */
export function renderNotFoundPage(lang: UILanguage, origin: string): string {
  const ko = lang !== 'en';
  const title = ko ? '페이지를 찾을 수 없습니다 (404) | 82SHOPS' : 'Page not found (404) | 82SHOPS';
  return `<!doctype html>
<html lang="${ko ? 'ko' : 'en'}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="robots" content="noindex, follow" />
    <link rel="canonical" href="${origin}${ko ? '/' : '/en'}" />
    <style>
      body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#F8FAFC;color:#0F172A;font-family:system-ui,-apple-system,'Noto Sans KR',sans-serif}
      main{max-width:560px;padding:40px 24px}
      h1{font-size:24px;margin:0 0 10px}
      p{line-height:1.65;color:#475569}
      a{color:#1d4ed8}
      ul{padding-left:18px;line-height:1.9}
      code{font-family:ui-monospace,monospace;background:#e2e8f0;padding:1px 5px;border-radius:4px}
    </style>
  </head>
  <body>
    <main>
      <p style="font-size:12px;letter-spacing:.04em;color:#64748b;margin:0 0 8px">82SHOPS · OPEN GLOBAL PRODUCT INTELLIGENCE</p>
      <h1>${ko ? '이 주소에는 등록된 페이지가 없습니다.' : 'Nothing is published at this address.'}</h1>
      <p>${
        ko
          ? '주소가 바뀌었거나, 모델 식별자가 정확하지 않을 수 있습니다. 아래에서 다시 찾아보세요. 모든 도감은 회원가입 없이 무료로 열람할 수 있습니다.'
          : 'The address may have changed, or the model identifier may be slightly off. Everything is free to read without an account.'
      }</p>
      <ul>
        <li><a href="${origin}${ko ? '/' : '/en'}">${ko ? '제품 도감 전체 보기' : 'Browse the catalog'}</a></li>
        <li><a href="${origin}${ko ? '/' : '/en'}?q=">${ko ? '모델번호로 검색' : 'Search by model number'}</a></li>
        <li><a href="${origin}${ko ? '/submit' : '/en/submit'}">${ko ? '공식 자료 제출하기' : 'Submit an official source'}</a></li>
        <li><a href="${origin}${ko ? '/rights' : '/en/rights'}">${ko ? '저작권·정정 신고' : 'Copyright &amp; corrections'}</a></li>
      </ul>
      <p style="font-size:12px">${ko ? 'GTIN으로 찾기: ' : 'Look up by GTIN: '}<code>${origin}/01/{GTIN}</code></p>
      <p style="font-size:12px">${ko ? '문의' : 'Contact'}: <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>
    </main>
  </body>
</html>`;
}
