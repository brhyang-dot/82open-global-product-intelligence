/**
 * Server-side SEO rendering.
 *
 * The SPA shell cannot describe individual products to crawlers, so every
 * crawlable route is answered with the shell plus route-specific tags injected
 * from here: title, description, canonical, hreflang, Open Graph/Twitter cards
 * and schema.org JSON-LD. `noscript` carries the same facts as readable HTML so
 * link previews and non-JS crawlers still see the product.
 *
 * Six languages, one canonical per language. Every page lists all six
 * alternates plus x-default, and the sitemap repeats that graph, so a Japanese
 * dossier is a first-class address rather than a client-side toggle.
 */
import type { ProductDossier, UILanguage } from '../src/types';
import {
  CONTACT_EMAIL,
  LICENCE_NAME,
  LICENCE_SCOPE,
  LICENCE_URL,
  OPERATING_PRINCIPLES,
  SITE_BRAND,
  SITE_DESCRIPTION,
  SITE_NAME,
  SITE_ORIGIN,
} from '../src/data/siteConfig';
import { DEFAULT_LANGUAGE, LANGUAGE_META, UI_LANGUAGES, langPrefix } from '../src/i18n/languages';
import { UI_COPY, msg } from '../src/i18n/translations';

export type Alternates = Partial<Record<UILanguage, string>> & { xDefault: string };

/**
 * Languages whose pages are indexed and listed in the sitemap.
 *
 * `ko` and `en` are the two languages a person writes and checks. The other four
 * carry machine translation drafts: they stay reachable and readable, but a page
 * whose body is an unreviewed draft is `noindex,follow` and is not advertised in
 * the sitemap, so an hreflang graph never points a crawler at an unreviewed
 * translation.
 */
export const INDEXABLE_LANGUAGES: UILanguage[] = ['ko', 'en'];

export function isIndexableLanguage(lang: UILanguage): boolean {
  return INDEXABLE_LANGUAGES.includes(lang);
}

/** Minimal shape of the recall summary joined onto a product document. */
export interface ProductRecallLink {
  recallId: string;
  headline: string;
  publishedAt: string;
  matchState: 'matched' | 'probable' | 'unmatched';
  sourceUrl?: string;
  riskLevel?: string;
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
  /** Search tags for `<meta name="keywords">` (recall pages). */
  keywords?: string[];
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

/**
 * schema.org dates are datetimes with a timezone; the catalogue records the day a
 * dossier was verified as YYYY-MM-DD. Rich Results reported the bare date as
 * "datetime value invalid / timezone missing", so a Korean midnight is attached.
 * A value that already carries a time is returned unchanged.
 */
export function isoDateTime(value: string, offset = '+09:00'): string {
  if (!value) return value;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00${offset}` : value;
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

const CATEGORY_LABEL: Record<ProductDossier['category'], Record<UILanguage, string>> = {
  industrial_components: {
    ko: '산업용 부품·장비',
    en: 'Industrial components',
    ja: '産業部品・装置',
    zh: '工业零部件与设备',
    es: 'Componentes industriales',
    de: 'Industriekomponenten',
  },
  electronics_instruments: {
    ko: '전자·계측 장비',
    en: 'Electronics & instruments',
    ja: '電子・計測機器',
    zh: '电子与测量仪器',
    es: 'Electrónica e instrumentos',
    de: 'Elektronik & Messtechnik',
  },
  tools_maintenance: {
    ko: '공구·설치·유지관리',
    en: 'Tools & maintenance',
    ja: '工具・設置・保守',
    zh: '工具与维护',
    es: 'Herramientas y mantenimiento',
    de: 'Werkzeuge & Wartung',
  },
  repair_parts: {
    ko: '수리·교체 부품',
    en: 'Repair & replacement parts',
    ja: '修理・交換部品',
    zh: '维修与更换部件',
    es: 'Repuestos y recambios',
    de: 'Ersatz- und Verschleißteile',
  },
  it_digital: {
    ko: 'IT·디지털',
    en: 'IT & digital',
    ja: 'IT・デジタル',
    zh: 'IT 与数码',
    es: 'TI y digital',
    de: 'IT & Digital',
  },
  home_appliance: {
    ko: '생활·가전',
    en: 'Home & appliances',
    ja: '生活・家電',
    zh: '家居与家电',
    es: 'Hogar y electrodomésticos',
    de: 'Haushalt & Geräte',
  },
};

function absolute(origin: string, pathOrUrl: string | undefined): string | undefined {
  if (!pathOrUrl) return undefined;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  return `${origin}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

/**
 * The hreflang graph for one page: `paths` gives the path suffix for every
 * language (`/p/x`, `/methodology`, ...) and Korean is the x-default.
 */
export function languagesForPath(
  origin: string,
  paths: Partial<Record<UILanguage, string>>,
  fallbackPath = '/'
): Alternates {
  const out = { xDefault: `${origin}${paths[DEFAULT_LANGUAGE] ?? fallbackPath}` } as Alternates;
  for (const lang of UI_LANGUAGES) {
    const path = paths[lang];
    if (path) out[lang] = `${origin}${path}`;
  }
  return out;
}

/** Same path suffix for every language, Korean without a prefix. */
function pathIn(lang: UILanguage, suffix: string): string {
  return `${langPrefix(lang)}${suffix}` || '/';
}

function alternatesForSuffix(origin: string, suffix: string): Alternates {
  const paths = {} as Record<UILanguage, string>;
  for (const lang of UI_LANGUAGES) paths[lang] = pathIn(lang, suffix);
  return languagesForPath(origin, paths);
}

/** hreflang graph restricted to the languages that are actually indexed. */
export function indexableAlternatesForSuffix(origin: string, suffix: string): Alternates {
  const paths = {} as Record<UILanguage, string>;
  for (const lang of INDEXABLE_LANGUAGES) paths[lang] = pathIn(lang, suffix);
  return languagesForPath(origin, paths);
}

const DOC_LABELS: Record<
  UILanguage,
  { specs: string; docs: string; none: string; browse: string; rights: string; source: string }
> = {
  ko: {
    specs: '등록된 기술 사양',
    docs: '공식 문서 원문 링크',
    none: '등록된 문서가 없습니다.',
    browse: '전체 제품 도감 보기',
    rights: '저작권·정정 신고',
    source: '무료 공익 참조 자료 · 광고 없음',
  },
  en: {
    specs: 'Recorded specifications',
    docs: 'Official document links',
    none: 'None recorded yet.',
    browse: 'Browse the full catalog',
    rights: 'Copyright &amp; takedown',
    source: 'Open, ad-free public reference',
  },
  ja: {
    specs: '登録された技術仕様',
    docs: '公式文書の原文リンク',
    none: '登録された文書はありません。',
    browse: '製品カタログ全体を見る',
    rights: '著作権・訂正の申告',
    source: '無料の公共参照資料 · 広告なし',
  },
  zh: {
    specs: '已登记的技术规格',
    docs: '官方文件原文链接',
    none: '尚未登记文件。',
    browse: '浏览完整产品图鉴',
    rights: '版权与更正申告',
    source: '免费公益参考资料 · 无广告',
  },
  es: {
    specs: 'Especificaciones registradas',
    docs: 'Enlaces a documentos oficiales',
    none: 'Aún no hay documentos registrados.',
    browse: 'Ver el catálogo completo',
    rights: 'Derechos y correcciones',
    source: 'Referencia pública gratuita · sin anuncios',
  },
  de: {
    specs: 'Erfasste technische Daten',
    docs: 'Links zu offiziellen Dokumenten',
    none: 'Noch keine Dokumente erfasst.',
    browse: 'Gesamten Katalog ansehen',
    rights: 'Urheberrecht und Korrekturen',
    source: 'Kostenlose öffentliche Referenz · keine Werbung',
  },
};

/** Recall block labels on a product dossier page. */
const RECALL_SECTION_LABEL: Record<UILanguage, string> = {
  ko: '리콜·안전공표',
  en: 'Recalls & safety notices',
  ja: 'リコール・安全情報',
  zh: '召回与安全公告',
  es: 'Retiradas y avisos de seguridad',
  de: 'Rückrufe und Sicherheitshinweise',
};

const RECALL_VERIFY_LABEL: Record<UILanguage, string> = {
  ko: '모델번호만 일치 · 확인 필요',
  en: 'model number only · verify',
  ja: '型番のみ一致 · 要確認',
  zh: '仅型号一致 · 需核对',
  es: 'solo coincide el modelo · verificar',
  de: 'nur Modellnummer · prüfen',
};

const PRODUCT_TITLE: Record<UILanguage, (name: string, model: string) => string> = {
  ko: (name, model) => `${name} · ${model} 사양·매뉴얼·호환 정보 | 82OPEN`,
  en: (name, model) => `${name} · ${model} specs, manuals & compatibility | 82OPEN`,
  ja: (name, model) => `${name} · ${model} の仕様・マニュアル・互換情報 | 82OPEN`,
  zh: (name, model) => `${name} · ${model} 规格、手册与兼容信息 | 82OPEN`,
  es: (name, model) => `${name} · ${model}: especificaciones, manuales y compatibilidad | 82OPEN`,
  de: (name, model) => `${name} · ${model}: Daten, Handbücher und Kompatibilität | 82OPEN`,
};

const PRODUCT_DESCRIPTION: Record<
  UILanguage,
  (p: ProductDossier, docs: number, summary: string) => string
> = {
  ko: (p, docs, summary) =>
    `${p.manufacturer} ${p.modelNumber} 공개 제품 도감: 공식 문서 링크 ${docs}건, 검증된 사양, 호환 모델, 오류 코드. 회원가입·광고 없이 무료 열람. ${summary}`,
  en: (p, docs, summary) =>
    `${p.manufacturer} ${p.modelNumber} — open product dossier: ${docs} official document links, verified specifications, compatible models and error codes. Free, no sign-in, no ads. ${summary}`,
  ja: (p, docs, summary) =>
    `${p.manufacturer} ${p.modelNumber} の公開ドシエ：公式文書リンク ${docs} 件、検証済み仕様、互換モデル、エラーコード。登録・広告なしで無料閲覧。${summary}`,
  zh: (p, docs, summary) =>
    `${p.manufacturer} ${p.modelNumber} 公开产品档案：官方文件链接 ${docs} 条、已核实规格、兼容型号与错误代码。无需注册、无广告，免费查阅。${summary}`,
  es: (p, docs, summary) =>
    `${p.manufacturer} ${p.modelNumber}: ficha pública con ${docs} enlaces a documentos oficiales, especificaciones verificadas, modelos compatibles y códigos de error. Gratis, sin registro ni anuncios. ${summary}`,
  de: (p, docs, summary) =>
    `${p.manufacturer} ${p.modelNumber}: offenes Produktdossier mit ${docs} Links zu offiziellen Dokumenten, geprüften Daten, kompatiblen Modellen und Fehlercodes. Kostenlos, ohne Konto und Werbung. ${summary}`,
};

/** Metadata for a product dossier at /p/:id or /{lang}/p/:id. */
export function productPageMeta(
  product: ProductDossier,
  lang: UILanguage,
  origin: string,
  localized?: { name: string; summary: string } | null,
  options?: { recalls?: ProductRecallLink[] }
): PageMeta {
  const suffix = `/p/${encodeURIComponent(product.id)}`;
  const canonical = `${origin}${pathIn(lang, suffix)}`;
  const localizedName =
    localized?.name || (lang === 'ko' ? product.nameKo : product.name);
  const summary = localized?.summary || (lang === 'ko' ? product.summaryKo : product.summaryEn);
  const docCount = product.documents.length;
  const labels = DOC_LABELS[lang];
  const t = UI_COPY[lang];

  const title = clip(PRODUCT_TITLE[lang](localizedName, product.modelNumber), 110);
  const description = clip(PRODUCT_DESCRIPTION[lang](product, docCount, summary), 300);

  const specs = product.specs
    .slice(0, 8)
    .map(
      (s) =>
        `<li><strong>${escapeHtml(lang === 'ko' ? s.labelKo : s.labelEn)}</strong>: ${escapeHtml(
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
        labels.source
      )}</p>
      <h1 style="font-size:26px;margin:0 0 6px">${escapeHtml(localizedName)}</h1>
      <p style="font-family:ui-monospace,monospace;margin:0 0 4px">${escapeHtml(
        product.manufacturer
      )} · ${escapeHtml(product.modelNumber)}${
        product.gtin ? ` · GTIN ${escapeHtml(product.gtin)}` : ''
      }</p>
      <p>${escapeHtml(summary)}</p>
      ${
        localized
          ? `<p style="font-size:12px;color:#92400e">${escapeHtml(t.aiDraftBanner)}</p>`
          : ''
      }
      <h2 style="font-size:17px;margin-top:24px">${escapeHtml(labels.specs)}</h2>
      <ul>${specs}</ul>
      <h2 style="font-size:17px;margin-top:24px">${escapeHtml(labels.docs)}</h2>
      <ul>${documentLinks || `<li>${escapeHtml(labels.none)}</li>`}</ul>
      <p style="font-size:12px;color:#475569">${escapeHtml(LICENCE_SCOPE[lang])}</p>
      <p style="font-size:12px;color:#475569">${escapeHtml(
        `${msg(lang, 'footer.contact')}`
      )} <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a> · <a href="${pathIn(
        lang,
        '/rights'
      )}">${labels.rights}</a></p>
      <p><a href="${escapeHtml(pathIn(lang, ''))}">${escapeHtml(labels.browse)}</a></p>
      <p style="font-size:12px;color:#475569">${escapeHtml(
        LANGUAGE_META[lang].native
      )} · hreflang: ${UI_LANGUAGES.map((code) => LANGUAGE_META[code].hreflang).join(', ')}</p>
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

  // A dossier is reference material, not a shop listing: nothing on this site is
  // for sale, there is no price and no buyer review. Google's Product rich result
  // only accepts a Product that carries offers, review or aggregateRating, and
  // Search Console reported the old Product entity as invalid [WNC-10030322].
  // Inventing a price or a rating to satisfy it would describe a sale that never
  // happens, so the dossier is published as a technical article about the
  // product instead, keeping the identifiers, official sources and safety
  // notices as they are.
  const identifiers: Array<Record<string, unknown>> = [];
  if (product.modelNumber) {
    identifiers.push({ '@type': 'PropertyValue', propertyID: 'MPN', value: product.modelNumber });
  }
  if (product.partNumbers.length) {
    identifiers.push({
      '@type': 'PropertyValue',
      propertyID: 'Part number',
      value: product.partNumbers.slice(0, 8).join(', '),
    });
  }
  if (gtinValue && gtinKey) {
    identifiers.push({
      '@type': 'PropertyValue',
      propertyID: gtinKey.replace('gtin', 'GTIN-'),
      value: gtinValue,
    });
  }

  const dossierLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'TechArticle',
    '@id': `${canonical}#article`,
    headline: clip(localizedName, 110),
    alternativeHeadline:
      [product.name, product.nameKo].filter((n) => n && n !== localizedName)[0] || undefined,
    description: clip(summary, 500),
    url: canonical,
    mainEntityOfPage: canonical,
    image: absolute(origin, product.imageUrl) ? [absolute(origin, product.imageUrl)] : undefined,
    inLanguage: LANGUAGE_META[lang].htmlLang,
    isAccessibleForFree: true,
    dateModified: isoDateTime(product.lastVerifiedDate),
    articleSection: CATEGORY_LABEL[product.category][lang],
    keywords: Array.from(
      new Set([product.brand, product.manufacturer, product.modelNumber, CATEGORY_LABEL[product.category][lang]])
    )
      .filter(Boolean)
      .join(', '),
    license: LICENCE_URL,
    author: { '@type': 'Organization', '@id': `${origin}/#organization`, name: '82OPEN', url: `${origin}/` },
    publisher: { '@type': 'Organization', '@id': `${origin}/#organization`, name: '82OPEN', url: `${origin}/` },
    about: {
      '@type': 'Thing',
      name: localizedName,
      sameAs: product.officialPageUrl ? [product.officialPageUrl] : undefined,
      identifier: identifiers.length ? identifiers : undefined,
    },
    citation: product.documents.map((d) => d.url).slice(0, 12),
    isBasedOn: product.sourceUrl || product.officialPageUrl,
  };

  const recalls = options?.recalls || [];
  if (recalls.length) {
    // The recall pages are the subject the product page points at, so a crawler
    // that finds the dossier also finds the safety notice (and vice versa).
    dossierLd.subjectOf = recalls.slice(0, 8).map((entry) => ({
      '@type': 'NewsArticle',
      '@id': `${origin}${pathIn(lang, `/recall/${encodeURIComponent(entry.recallId)}`)}#article`,
      headline: entry.headline,
      datePublished: entry.publishedAt,
      url: `${origin}${pathIn(lang, `/recall/${encodeURIComponent(entry.recallId)}`)}`,
      citation: entry.sourceUrl,
    }));
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      {
        '@type': 'ListItem',
        position: 1,
        name: t.navCatalog,
        item: `${origin}${pathIn(lang, '')}`,
      },
      {
        '@type': 'ListItem',
        position: 2,
        name: CATEGORY_LABEL[product.category][lang],
        item: `${origin}${pathIn(lang, '')}?q=${encodeURIComponent(product.category)}`,
      },
      { '@type': 'ListItem', position: 3, name: localizedName, item: canonical },
    ],
  };

  const recallBlock = recalls.length
    ? `
      <div style="margin-top:24px;border-top:1px solid #e2e8f0;padding-top:14px">
        <h2 style="font-size:17px;margin:0 0 8px">${escapeHtml(RECALL_SECTION_LABEL[lang])} (${recalls.length})</h2>
        <ul>${recalls
          .slice(0, 8)
          .map(
            (entry) =>
              `<li><a href="${escapeHtml(
                `${origin}${pathIn(lang, `/recall/${encodeURIComponent(entry.recallId)}`)}`
              )}">${escapeHtml(entry.headline)}</a> — ${escapeHtml(entry.publishedAt)}${
                entry.matchState === 'probable' ? ` (${escapeHtml(RECALL_VERIFY_LABEL[lang])})` : ''
              }</li>`
          )
          .join('')}</ul>
      </div>`
    : '';

  return {
    lang,
    title,
    description,
    canonical,
    alternates: isIndexableLanguage(lang)
      ? alternatesForSuffix(origin, suffix)
      : indexableAlternatesForSuffix(origin, suffix),
    // A dossier translated by a model is readable but not advertised: the page
    // says it is a draft, so only ko/en carry an index directive.
    robots: isIndexableLanguage(lang)
      ? 'index, follow, max-image-preview:large'
      : 'noindex, follow',
    ogType: 'article',
    image: absolute(origin, product.imageUrl),
    jsonLd: [dossierLd, breadcrumbLd],
    noscriptHtml: noscriptHtml.replace('</div>', `${recallBlock}\n    </div>`),
  };
}

interface ViewCopy {
  title: string;
  description: string;
}

/**
 * Metadata for a static view. Korean and English keep the long-standing SEO
 * copy; the four added languages are composed from the same dictionary the page
 * renders, so the search snippet always matches the page.
 */
function viewCopy(view: string, lang: UILanguage): ViewCopy {
  const t = UI_COPY[lang];
  switch (view) {
    case 'catalog':
      return { title: `${t.heroTitle} | 82OPEN`, description: t.heroSubtitle };
    case 'methodology':
      return {
        title: `${msg(lang, 'method.eyebrow')} | 82OPEN`,
        description: msg(lang, 'method.intro'),
      };
    case 'submit':
      return {
        title: `${t.navSubmit} — 82OPEN`,
        description: msg(lang, 'view.submitDesc'),
      };
    case 'compare':
      return {
        title: `${t.navCompare} — ${msg(lang, 'compare.eyebrow')} | 82OPEN`,
        description: msg(lang, 'compare.intro'),
      };
    case 'knowledge':
      return {
        title: `${msg(lang, 'footer.knowledge')} | 82OPEN`,
        description: msg(lang, 'view.knowledgeDesc'),
      };
    case 'privacy':
      return { title: `${msg(lang, 'footer.privacy')} | 82OPEN`, description: msg(lang, 'view.privacyDesc') };
    case 'terms':
      return { title: `${msg(lang, 'footer.terms')} | 82OPEN`, description: msg(lang, 'view.termsDesc') };
    case 'rights':
      return { title: `${msg(lang, 'footer.rights')} | 82OPEN`, description: msg(lang, 'view.rightsDesc') };
    case 'admin':
      return {
        title: `Admin — 82OPEN`,
        description: 'Administrator-only maintenance console.',
      };
    default:
      return { title: `${t.heroTitle} | 82OPEN`, description: t.heroSubtitle };
  }
}

const LEGACY_VIEW_COPY: Record<string, { ko: ViewCopy; en: ViewCopy }> = {
  catalog: {
    ko: {
      title: '82OPEN — 세계의 제품 지식, 누구나 자기 언어로',
      description:
        '제조사에 종속되지 않은 공익형 제품 지식망. 모델번호·GTIN으로 공식 사양, 원문 매뉴얼 링크, 호환 모델, 다국어 요약을 회원가입·광고 없이 무료로 확인하세요. 메타데이터는 CC BY-SA 4.0으로 공개됩니다.',
    },
    en: {
      title: '82OPEN — Open Global Product Intelligence',
      description:
        'An independent, ad-free product knowledge layer. Look up official specifications, manual links, compatible models and multilingual summaries by model number or GTIN — free, no sign-in. Metadata is published under CC BY-SA 4.0.',
    },
  },
  submit: {
    ko: {
      title: '자료 제출 — 공식 출처로 제품 도감 만들기 | 82OPEN',
      description:
        '제품 공식 URL, 사양서 텍스트, PDF를 올리면 AI가 초안을 만들고 출처·확인일과 함께 등록됩니다. 게시된 도감은 누구나 무료로 열람하고 QR로 공유할 수 있습니다.',
    },
    en: {
      title: 'Submit a Source — Build a Product Dossier | 82OPEN',
      description:
        'Paste an official product URL, spec text or PDF datasheet. AI drafts the record, you review it, and it is published with its source and verification date for anyone to read and share by QR.',
    },
  },
  compare: {
    ko: {
      title: '모델 비교 — 사양·호환·출처 나란히 보기 | 82OPEN',
      description:
        '최대 3개 모델의 기술 사양, 출처, 호환 관계를 나란히 비교합니다. 모든 비교는 공개된 원문 출처 링크와 함께 제공됩니다.',
    },
    en: {
      title: 'Compare Models Side by Side | 82OPEN',
      description:
        'Compare up to three models across specifications, provenance and compatibility, with links to the original sources for every value.',
    },
  },
  methodology: {
    ko: {
      title: '검증 원칙 — 등록됨 ≠ 검증됨 | 82OPEN',
      description:
        '82OPEN가 제품 정보를 수집·검증·표기하는 원칙: 1차 출처 우선, 확인일 표기, AI 초안 구분, 광고·유료 노출 없음, 원문 저작권 존중.',
    },
    en: {
      title: 'Verification Methodology — Registered is not Verified | 82OPEN',
      description:
        'How 82OPEN collects, verifies and labels product data: primary sources first, explicit verification dates, AI drafts marked as drafts, no ads or paid placement, manufacturer copyright respected.',
    },
  },
  knowledge: {
    ko: {
      title: 'Knowledge Base — 제품 OSINT·정품 검증 가이드 | 82OPEN',
      description:
        '모델번호·지역 SKU·GTIN 교차 검증, GS1 Mod-10 체크 디지트 검사기, 정품 판별, 원문 출처 확인 방법을 정리한 무료 교육 자료.',
    },
    en: {
      title: 'Knowledge Base — Product OSINT & GTIN Verification | 82OPEN',
      description:
        'Free guides on identifier triangulation, GS1 Mod-10 check-digit validation, counterfeit checks and primary-source research for product data.',
    },
  },
  privacy: {
    ko: {
      title: '개인정보 처리방침 | 82OPEN',
      description:
        '회원가입 없이 열람할 수 있으며, 계정은 저장·기여 시에만 선택적으로 사용됩니다. 수집 항목, 보관, 제3자(Google Firebase·Gemini·GA4), 광고 미사용을 안내합니다.',
    },
    en: {
      title: 'Privacy Policy | 82OPEN',
      description:
        'No account is required to read anything. This policy explains what is stored when you optionally sign in, how AI requests are processed, which processors are used, and that no advertising or data sale takes place.',
    },
  },
  terms: {
    ko: {
      title: '이용약관 | 82OPEN',
      description:
        '무료·비상업 공익 서비스의 이용 조건, 콘텐츠 라이선스(CC BY-SA 4.0 메타데이터 / 제조사 원문 저작권), 금지 행위, 보증의 한계를 안내합니다.',
    },
    en: {
      title: 'Terms of Use | 82OPEN',
      description:
        'Terms for this free, non-commercial public-interest service: content licensing, acceptable use, absence of warranty, and how corrections are handled.',
    },
  },
  rights: {
    ko: {
      title: '저작권·정정·권리침해 신고 | 82OPEN',
      description:
        '제조사·권리자를 위한 안내: 원문 매뉴얼은 링크만 제공하며 복제하지 않습니다. 삭제·정정 요청은 sockopower@gmail.com으로 접수하며 처리 절차와 기한을 안내합니다.',
    },
    en: {
      title: 'Copyright, Corrections & Takedown Requests | 82OPEN',
      description:
        'For manufacturers and rights holders: manuals are linked, never copied. Request a correction or removal at sockopower@gmail.com; process and response times are described here.',
    },
  },
  admin: {
    ko: {
      title: '관리자 검토 콘솔 | 82OPEN',
      description: '오류 제보와 소유권 신청을 처리하는 관리자 전용 화면입니다.',
    },
    en: {
      title: 'Maintenance Console | 82OPEN',
      description: 'Administrator-only console for resolving error reports and ownership claims.',
    },
  },
};

export function viewPageMeta(
  view: string,
  lang: UILanguage,
  origin: string,
  extra?: { productCount?: number }
): PageMeta {
  const legacy = LEGACY_VIEW_COPY[view] || LEGACY_VIEW_COPY.catalog;
  const text: ViewCopy =
    lang === 'ko' || lang === 'en' ? legacy[lang] : viewCopy(view === '' ? 'catalog' : view, lang);
  const t = UI_COPY[lang];
  const suffix = view === 'catalog' ? '' : `/${view}`;
  const canonical = `${origin}${pathIn(lang, suffix)}`;

  const jsonLd: Array<Record<string, unknown>> = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${origin}/#website`,
      url: `${origin}/`,
      name: SITE_NAME,
      alternateName: [SITE_BRAND, '82OPEN Global Product Intelligence'],
      description: SITE_DESCRIPTION.en,
      inLanguage: UI_LANGUAGES.map((code) => LANGUAGE_META[code].htmlLang),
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
      name: SITE_NAME,
      alternateName: [SITE_BRAND],
      url: `${origin}/`,
      logo: `${origin}/favicon-192.png`,
      email: CONTACT_EMAIL,
      // Named as its own entity: same-name pages on a sibling subdomain are what
      // made this project read as part of the 82shops.com RWA desk.
      description: SITE_DESCRIPTION.en,
      disambiguatingDescription:
        'A public-interest product and recall intelligence project, operated separately from 82shops.com (an English RWA and real-estate desk) and from vow.ai.kr.',
      contactPoint: [
        {
          '@type': 'ContactPoint',
          email: CONTACT_EMAIL,
          contactType: lang === 'ko' ? '저작권·정정·데이터 문의' : 'copyright, correction and data inquiries',
          availableLanguage: UI_LANGUAGES.map((code) => LANGUAGE_META[code].hreflang),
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
      inLanguage: LANGUAGE_META[lang].htmlLang,
      isAccessibleForFree: true,
      license: LICENCE_URL,
      isPartOf: { '@id': `${origin}/#website` },
    },
  ];

  if (view === 'catalog' && typeof extra?.productCount === 'number') {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      name: t.navCatalog,
      numberOfItems: extra.productCount,
      itemListOrder: 'https://schema.org/ItemListOrderDescending',
    });
  }

  const principle = LICENCE_SCOPE[lang];
  const noscriptHtml = `
    <div style="max-width:760px;margin:0 auto;padding:32px 20px;font-family:system-ui,-apple-system,'Noto Sans KR',sans-serif;line-height:1.65">
      <h1 style="font-size:24px;margin:0 0 8px">${escapeHtml(text.title)}</h1>
      <p>${escapeHtml(text.description)}</p>
      <ul>${OPERATING_PRINCIPLES[lang]
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join('')}</ul>
      <p style="font-size:12px;color:#475569">${escapeHtml(principle)}</p>
      <p style="font-size:12px;color:#475569">${escapeHtml(msg(lang, 'footer.contact'))} <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>
    </div>`;

  return {
    lang,
    title: text.title,
    description: text.description,
    canonical,
    alternates: alternatesForSuffix(origin, suffix),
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

  const hreflang = [
    ...Object.keys(meta.alternates)
      .filter((code) => code !== 'xDefault')
      .map(
        (code) =>
          `<link rel="alternate" hreflang="${LANGUAGE_META[code as UILanguage].hreflang}" href="${escapeHtml(
            meta.alternates[code as UILanguage] as string
          )}" />`
      ),
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(meta.alternates.xDefault)}" />`,
  ];

  const image = meta.image || `${origin}/og-image.png`;

  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    `<meta name="title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    meta.keywords && meta.keywords.length
      ? `<meta name="keywords" content="${escapeHtml(meta.keywords.join(', '))}" />`
      : '',
    `<meta name="robots" content="${escapeHtml(meta.robots)}" />`,
    `<meta name="rights" content="${escapeHtml(
      `Metadata &amp; summaries ${LICENCE_NAME}; original manuals remain with their manufacturers.`
    )}" />`,
    `<link rel="canonical" href="${escapeHtml(meta.canonical)}" />`,
    `<link rel="license" href="${escapeHtml(LICENCE_URL)}" />`,
    ...hreflang,
    `<meta property="og:type" content="${meta.ogType}" />`,
    `<meta property="og:site_name" content="${escapeHtml(SITE_NAME)}" />`,
    `<meta property="og:url" content="${escapeHtml(meta.canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
    `<meta property="og:locale" content="${LANGUAGE_META[meta.lang].ogLocale}" />`,
    ...UI_LANGUAGES.filter((code) => code !== meta.lang).map(
      (code) => `<meta property="og:locale:alternate" content="${LANGUAGE_META[code].ogLocale}" />`
    ),
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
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

  html = html.replace(/<html lang="[^"]*">/, `<html lang="${LANGUAGE_META[meta.lang].htmlLang}">`);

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

/**
 * Dynamic sitemap: every crawlable path in every language for seeds + public
 * Firestore records, with the full hreflang set on each entry.
 */
export function buildSitemap(
  products: ProductDossier[],
  origin: string,
  options: {
    baseUrl?: string;
    /** Recall pages to append: index, details, and brand/model hubs. */
    recallEntries?: Array<{
      suffix: string;
      lastmod: string;
      changefreq: string;
      priority: string;
      /** Languages to publish this URL in. Defaults to the indexable set. */
      languages?: UILanguage[];
    }>;
    /** Cross-border shopping hazard hub entries (`/direct-buy` + fixed hubs, 2–20 URLs). */
    directBuyEntries?: Array<{
      suffix: string;
      lastmod: string;
      changefreq: string;
      priority: string;
      languages?: UILanguage[];
    }>;
  } = {}
): string {
  const today = new Date().toISOString().split('T')[0];
  const base = options.baseUrl || origin;

  const staticPaths = [
    { path: '', changefreq: 'daily', priority: 1.0 },
    { path: '/submit', changefreq: 'weekly', priority: 0.7 },
    { path: '/compare', changefreq: 'weekly', priority: 0.5 },
    { path: '/methodology', changefreq: 'monthly', priority: 0.7 },
    { path: '/knowledge', changefreq: 'monthly', priority: 0.8 },
    { path: '/rights', changefreq: 'monthly', priority: 0.6 },
    { path: '/privacy', changefreq: 'yearly', priority: 0.3 },
    { path: '/terms', changefreq: 'yearly', priority: 0.3 },
  ];

  const entries: string[] = [];

  const urlEntry = (
    suffix: string,
    changefreq: string,
    priority: string,
    lastmod: string,
    languages: UILanguage[] = INDEXABLE_LANGUAGES
  ) => {
    const loc = (lang: UILanguage) => `${base}${pathIn(lang, suffix)}`;
    for (const lang of languages) {
      const alternates = languages.map(
        (code) =>
          `    <xhtml:link rel="alternate" hreflang="${LANGUAGE_META[code].hreflang}" href="${escapeXml(
            loc(code)
          )}" />`
      );
      alternates.push(
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${escapeXml(
          loc(languages.includes(DEFAULT_LANGUAGE) ? DEFAULT_LANGUAGE : languages[0])
        )}" />`
      );
      entries.push(
        `  <url>\n    <loc>${escapeXml(loc(lang))}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>${changefreq}</changefreq>\n    <priority>${(
          Number(priority) - (lang === DEFAULT_LANGUAGE ? 0 : 0.1) > 0.1
            ? Number(priority) - (lang === DEFAULT_LANGUAGE ? 0 : 0.1)
            : 0.1
        ).toFixed(1)}</priority>\n${alternates.join('\n')}\n  </url>`
      );
    }
  };

  for (const item of staticPaths) {
    // Policy and tool pages are translated by hand, so all six languages stay in
    // the sitemap for them.
    urlEntry(item.path, item.changefreq, item.priority.toFixed(1), today, UI_LANGUAGES);
  }

  // The recall statistics hub and the product check are written in Korean and
  // English only; their other language prefixes render the English page with a
  // line saying so, so listing them in four more languages would advertise a
  // translation that does not exist.
  for (const item of [
    { path: '/stats', changefreq: 'daily', priority: 0.8 },
    { path: '/check', changefreq: 'weekly', priority: 0.7 },
  ]) {
    urlEntry(item.path, item.changefreq, item.priority.toFixed(1), today, INDEXABLE_LANGUAGES);
  }

  for (const product of products) {
    const lastmod = (product.lastVerifiedDate || today).slice(0, 10);
    urlEntry(`/p/${encodeURIComponent(product.id)}`, 'weekly', '0.9', escapeXml(lastmod));
  }

  for (const recall of options.recallEntries || []) {
    urlEntry(
      recall.suffix,
      recall.changefreq,
      recall.priority,
      escapeXml(recall.lastmod),
      recall.languages || INDEXABLE_LANGUAGES
    );
  }

  for (const entry of options.directBuyEntries || []) {
    urlEntry(
      entry.suffix,
      entry.changefreq,
      entry.priority,
      escapeXml(entry.lastmod),
      entry.languages || INDEXABLE_LANGUAGES
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${entries.join('\n')}
</urlset>`;
}

export function buildRobots(origin: string): string {
  return `# 82OPEN Open Global Product Intelligence — public-interest product knowledge
# Free to read without an account. Metadata CC BY-SA 4.0; manuals belong to their manufacturers.

User-agent: *
Allow: /
Disallow: /assets/aistudio/
Disallow: /admin
Disallow: /api/
Disallow: /internal/

Sitemap: ${origin}/sitemap.xml
`;
}

/** Static 404 page with a real HTTP 404 status, in the visitor's language. */
export function renderNotFoundPage(lang: UILanguage, origin: string): string {
  const labels = DOC_LABELS[lang];
  const home = pathIn(lang, '');
  const title = `${msg(lang, 'notfound.title')} | 82OPEN`;
  return `<!doctype html>
<html lang="${LANGUAGE_META[lang].htmlLang}">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeHtml(title)}</title>
    <meta name="robots" content="noindex, follow" />
    <link rel="canonical" href="${escapeHtml(`${origin}${home}`)}" />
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
      <p style="font-size:12px;letter-spacing:.04em;color:#64748b;margin:0 0 8px">82OPEN · OPEN GLOBAL PRODUCT INTELLIGENCE</p>
      <h1>${escapeHtml(msg(lang, 'notfound.title'))}</h1>
      <p>${escapeHtml(msg(lang, 'notfound.body'))}</p>
      <ul>
        <li><a href="${escapeHtml(`${origin}${home}`)}">${escapeHtml(labels.browse)}</a></li>
        <li><a href="${escapeHtml(`${origin}${pathIn(lang, '/submit')}`)}">${escapeHtml(
          UI_COPY[lang].navSubmit
        )}</a></li>
        <li><a href="${escapeHtml(`${origin}${pathIn(lang, '/rights')}`)}">${escapeHtml(labels.rights)}</a></li>
      </ul>
      <p style="font-size:12px">GTIN: <code>${escapeHtml(`${origin}/01/{GTIN}`)}</code></p>
      <p style="font-size:12px">${escapeHtml(msg(lang, 'footer.contact'))} <a href="mailto:${CONTACT_EMAIL}">${CONTACT_EMAIL}</a></p>
    </main>
  </body>
</html>`;
}
