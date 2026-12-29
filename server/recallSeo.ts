/**
 * Server-side rendering for the recall family of pages.
 *
 *   /recall                      index of every published alert
 *   /recall/{recallId}           one alert, in six languages
 *   /recall/brand/{brandKey}     brand hub — where an unmatched alert still lands
 *   /recall/model/{modelKey}     model hub — the "is my model recalled" query
 *
 * Each page is answered with the SPA shell plus route-specific head tags and a
 * `noscript` body carrying the same facts, exactly like the product dossiers, so
 * a crawler indexes the alert rather than an empty shell. Body text in ja/zh/es/de
 * comes from the stored translation draft when one exists; otherwise the page
 * shows the source text and says so.
 */
import type { UILanguage } from '../src/types';
import { LANGUAGE_META, UI_LANGUAGES } from '../src/i18n/languages';
import type { RecallRecord } from './ingest/types';
import type { RecallCopy } from '../src/data/recallCopy';
import { escapeHtml, indexableAlternatesForSuffix, isIndexableLanguage, isoDateTime, languagesForPath, type Alternates, type PageMeta } from './seo';
import { modelTokens } from './ingest/normalize';
import { RECALL_COPY } from '../src/data/recallCopy';
import { SITE_NAME, SITE_ORIGIN, LICENCE_SCOPE } from '../src/data/siteConfig';
import { p1Copy } from '../src/data/portalP1Copy';
import { recallGroupLabel, recallGroupOf } from '../src/data/recallGroups';
import { hazardKey, hazardKeys, hazardLabel, labelIn } from '../src/data/recallLabels';
import {
  recallKeywordIds,
  recallKeywordLabel,
  recallKeywords,
  recallSearchText,
  recallTagChips,
} from '../src/data/recallTags';
import type { ProductRecallSummary } from './ingest/store';

const LANGUAGE_LABEL: Record<UILanguage, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文',
  es: 'Español',
  de: 'Deutsch',
};

/** A brand or model hub needs this many alerts before it is a page worth indexing. */
export const RECALL_HUB_MIN_RECORDS = 3;

/** Records per server-rendered index page and per browser page. */
export const RECALL_PAGE_SIZE = 50;

/** Filter that both the API and the server-rendered index understand. */
export interface RecallFilter {
  q?: string;
  source?: string;
  brand?: string;
  model?: string;
  risk?: string;
  category?: string;
  /** One of the nine cross-source product groups (see recallGroups.ts). */
  group?: string;
  /** A defect keyword id from recallTags.ts (fire, battery, braking, …). */
  keyword?: string;
  country?: string;
  productId?: string;
  year?: string;
  gtin?: string;
}

export function filterRecallRecords(records: RecallRecord[], filter: RecallFilter): RecallRecord[] {
  let out = records;
  const q = (filter.q || '').trim().toLowerCase();
  if (filter.source) out = out.filter((record) => record.source === filter.source);
  if (filter.group) out = out.filter((record) => recallGroupOf(record) === filter.group);
  if (filter.keyword) out = out.filter((record) => recallKeywordIds(record).includes(filter.keyword as string));
  if (filter.brand) out = out.filter((record) => slugKey(record.product.brand || '') === slugKey(filter.brand as string));
  if (filter.model) {
    const wanted = filter.model.trim().toUpperCase();
    out = out.filter((record) =>
      [record.product.model, ...(record.product.models || [])]
        .filter(Boolean)
        .some((value) =>
          value === filter.model ||
          value.toUpperCase() === wanted ||
          modelTokens(value).some((token) => token.toUpperCase() === wanted)
        )
    );
  }
  if (filter.risk) {
    const wanted = filter.risk.toLowerCase();
    // Facet chips carry the canonical hazard bucket (injuries, burns, fire…);
    // a hand-typed raw value such as "Injury" still matches the published word.
    out = out.filter((record) =>
      record.hazard.riskTypes.some(
        (risk) => hazardKey(risk) === wanted || risk.toLowerCase().includes(wanted)
      )
    );
  }
  if (filter.category) {
    out = out.filter((record) => slugKey(record.product.categorySource || '') === slugKey(filter.category as string));
  }
  if (filter.country) {
    out = out.filter((record) =>
      slugKey(`${record.notifyingCountry || ''} ${record.jurisdiction || ''}`).includes(slugKey(filter.country as string))
    );
  }
  if (filter.year) {
    out = out.filter((record) => record.publishedAt.startsWith(filter.year as string));
  }
  if (filter.productId) out = out.filter((record) => record.match.dossierId === filter.productId);
  if (filter.gtin) {
    const digits = (filter.gtin || '').replace(/\D/g, '');
    out = out.filter((record) => (record.product.barcode || '').replace(/\D/g, '') === digits);
  }
  if (q) {
    // recallSearchText adds the derived tags (brand, models, model year, campaign
    // number, product group, hazard words and bilingual defect keywords) on top
    // of the published text, so "화재", "제동장치" or "2026" find their records.
    out = out.filter((record) => recallSearchText(record).includes(q));
  }
  return out;
}

export interface RecallFacetItem {
  key: string;
  label: string;
  count: number;
}

export interface RecallFacets {
  sources: RecallFacetItem[];
  risks: RecallFacetItem[];
  /** Cross-source product groups, in English — callers localise by key. */
  groups: RecallFacetItem[];
  /** Defect keywords (fire, battery, braking, …), in English — localise by key. */
  keywords: RecallFacetItem[];
  countries: RecallFacetItem[];
  years: RecallFacetItem[];
  brands: RecallFacetItem[];
}

function countBy(records: RecallRecord[], pick: (record: RecallRecord) => string | undefined): Map<string, number> {
  const counts = new Map<string, number>();
  for (const record of records) {
    const value = pick(record);
    if (!value) continue;
    counts.set(value, (counts.get(value) || 0) + 1);
  }
  return counts;
}

/** Counts over the *filtered* set, so a facet never offers a dead end. */
export function recallFacets(records: RecallRecord[]): RecallFacets {
  const label = (source: string) => SOURCE_LABEL[source as RecallRecord['source']] || source;
  const toItems = (counts: Map<string, number>, limit = 30, labeler?: (key: string) => string) =>
    Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, limit)
      .map(([key, count]) => ({ key, label: labeler ? labeler(key) : key, count }));

  const riskCounts = new Map<string, number>();
  const groupCounts = new Map<string, number>();
  const keywordCounts = new Map<string, number>();
  for (const record of records) {
    // Canonical buckets: "Injury" and "Injuries" are one chip, not two.
    for (const key of hazardKeys(record.hazard.riskTypes)) {
      riskCounts.set(key, (riskCounts.get(key) || 0) + 1);
    }
    const group = recallGroupOf(record);
    groupCounts.set(group, (groupCounts.get(group) || 0) + 1);
    for (const keywordId of recallKeywordIds(record)) {
      keywordCounts.set(keywordId, (keywordCounts.get(keywordId) || 0) + 1);
    }
  }

  return {
    sources: toItems(countBy(records, (r) => r.source), 10, label),
    risks: toItems(riskCounts, 10, (key) => hazardLabel(key).en),
    groups: toItems(groupCounts, 10, (key) => recallGroupLabel(key).en),
    keywords: toItems(keywordCounts, 12, (key) => recallKeywordLabel(key).en),
    countries: toItems(countBy(records, (r) => r.notifyingCountry || r.jurisdiction), 10),
    years: toItems(countBy(records, (r) => r.publishedAt.slice(0, 4)), 10),
    brands: toItems(countBy(records, (r) => r.product.brand), 10),
  };
}


/**
 * Links to the two P1 pages, written into the server HTML of every recall page so
 * a crawler (and a reader without JavaScript) can reach the statistics hub and the
 * product check from the alert family, not only from the footer.
 */
function p1Links(lang: UILanguage, origin: string): string {
  const copy = p1Copy(lang);
  const directBuyLabel = lang === 'ko' ? '직구 유해물질' : 'Cross-Border Safety';
  return `<p style="font-size:13px"><a href="${escapeHtml(`${origin}${pathIn(lang, '/stats')}`)}">${escapeHtml(
    copy.statsTitle
  )}</a> · <a href="${escapeHtml(`${origin}${pathIn(lang, '/check')}`)}">${escapeHtml(
    copy.checkTitle
  )}</a> · <a href="${escapeHtml(`${origin}${pathIn(lang, '/direct-buy')}`)}">${escapeHtml(directBuyLabel)}</a></p>`;
}

function pathIn(lang: UILanguage, suffix: string): string {
  return `${LANGUAGE_META[lang].prefix}${suffix}` || '/';
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

/** Title and summary in the requested language, or the source text with a note. */
export function localizedRecall(
  record: RecallRecord,
  lang: UILanguage
): { title: string; summary: string; translated: boolean } {
  const stored = record.translations?.[lang];
  if (stored?.title) {
    return { title: stored.title, summary: stored.summary || record.summary, translated: true };
  }
  return { title: record.title, summary: record.summary, translated: false };
}

function identifierRows(record: RecallRecord, copy: RecallCopy): string {
  const rows: Array<[string, string | undefined]> = [
    [copy.brandLabel, record.product.brand],
    [copy.modelLabel, record.product.model],
    [copy.barcodeLabel, record.product.barcode],
    [copy.batchLabel, record.product.batch],
    [copy.categoryLabel, record.product.categorySource],
  ];
  return rows
    .filter(([, value]) => Boolean(value))
    .map(
      ([label, value]) =>
        `<tr><th style="text-align:left;padding:6px 12px 6px 0;font-weight:600;white-space:nowrap">${escapeHtml(
          label
        )}</th><td style="padding:6px 0;font-family:ui-monospace,monospace">${escapeHtml(String(value))}</td></tr>`
    )
    .join('');
}

function conclusion(record: RecallRecord, copy: RecallCopy): string {
  if (record.match.state === 'matched') return copy.conclusionMatched;
  if (record.match.state === 'probable') return copy.conclusionProbable;
  return copy.conclusionUnmatched;
}

const SOURCE_LABEL: Record<RecallRecord['source'], string> = {
  eu_safety_gate: 'EU Safety Gate',
  us_cpsc: 'US CPSC',
  us_nhtsa: 'US NHTSA',
  ca_recalls: 'Health Canada',
  uk_opss: 'UK OPSS',
  openfda: 'openFDA',
  kr_safetykorea: '제품안전정보센터 (safetykorea.kr)',
  kr_car: '국토교통부 자동차리콜센터 (car.go.kr)',
};

function detailNoscript(record: RecallRecord, lang: UILanguage, origin: string, tagListHtml = ''): string {
  const copy = RECALL_COPY[lang];
  const text = localizedRecall(record, lang);
  // A building-material or building-system alert links to the public-interest
  // desk with the material / installation-risk wording.
  const recordGroup = recallGroupOf(record);
  const canonicalPath = pathIn(lang, `/recall/${encodeURIComponent(record.recallId)}`);
  const faq = [
    [copy.faqQ1, copy.faqA1],
    [copy.faqQ2, copy.faqA2],
    [copy.faqQ3, copy.faqA3],
  ]
    .map(([q, a]) => `<li><strong>${escapeHtml(q)}</strong><br/>${escapeHtml(a)}</li>`)
    .join('');

  return `
    <div style="max-width:820px;margin:0 auto;padding:32px 20px;font-family:system-ui,-apple-system,'Noto Sans KR',sans-serif;line-height:1.65;color:#0f172a">
      <p style="font-size:12px;color:#475569;margin:0 0 6px">${escapeHtml(SITE_NAME)} · ${escapeHtml(copy.eyebrow)}</p>
      <h1 style="font-size:26px;margin:0 0 6px">${escapeHtml(text.title)}</h1>
      <p style="font-weight:600;color:#b91c1c;margin:0 0 4px">${escapeHtml(conclusion(record, copy))}</p>
      <p style="font-size:12px;color:#475569;margin:0 0 14px">${escapeHtml(
        `${copy.publishedLabel}: ${record.publishedAt} · ${copy.jurisdictionLabel}: ${record.jurisdiction} · ${SOURCE_LABEL[record.source]}`
      )}</p>
      <p>${escapeHtml(text.summary)}</p>
      ${text.translated ? `<p style="font-size:12px;color:#92400e">${escapeHtml(copy.translatedNote)}</p>` : `<p style="font-size:12px;color:#475569">${escapeHtml(copy.originalNote)}</p>`}
      <h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.checkTitle)}</h2>
      <table style="border-collapse:collapse">${identifierRows(record, copy)}</table>
      <h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.hazardTitle)}</h2>
      <p>${escapeHtml(record.hazard.riskTypes.join(', '))}${record.hazard.riskTypes.length ? ' — ' : ''}${escapeHtml(
        clip(record.hazard.danger, 900)
      )}</p>
      ${
        record.measures.length
          ? `<h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.measuresTitle)}</h2><ul>${record.measures
              .map((m) => `<li>${escapeHtml([m.operator, m.measure, m.effectiveDate].filter(Boolean).join(' · '))}</li>`)
              .join('')}</ul>`
          : ''
      }
      ${
        record.consumerAction
          ? `<h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.consumerTitle)}</h2><p>${escapeHtml(
              clip(record.consumerAction, 500)
            )}</p>`
          : ''
      }
      ${
        record.legalBasis.length
          ? `<h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.standardsTitle)}</h2><p>${escapeHtml(
              record.legalBasis.join(' · ')
            )}</p>`
          : ''
      }
      <h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.sourceTitle)}</h2>
      <p><a href="${escapeHtml(record.sourceUrl)}" rel="nofollow noopener">${escapeHtml(record.sourceUrl)}</a></p>
      ${tagListHtml}
      <aside style="margin-top:22px;border:1px solid #e2e8f0;border-radius:10px;padding:12px 14px;font-size:13px;line-height:1.6">
        <strong>${escapeHtml(recordGroup === 'construction' ? copy.vowTitleConstruction : copy.vowTitle)}</strong><br/>${escapeHtml(
          recordGroup === 'construction' ? copy.vowBodyConstruction : copy.vowBody
        )}<br/><a href="https://vow.ai.kr/ask" rel="noopener" style="color:#1d4ed8">${escapeHtml(copy.vowLink)}</a>
      </aside>
      <h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.faqTitle)}</h2>
      <ul>${faq}</ul>
      <p><a href="${escapeHtml(`${origin}${pathIn(lang, '/recall')}`)}">${escapeHtml(copy.indexLink)}</a>${
        record.match.dossierId
          ? ` · <a href="${escapeHtml(`${origin}${pathIn(lang, `/p/${encodeURIComponent(record.match.dossierId)}`)}`)}">${escapeHtml(
              copy.matchedDossier
            )}</a>`
          : ''
      }</p>
      ${p1Links(lang, origin)}
      <p style="font-size:12px;color:#475569">${escapeHtml(LICENCE_SCOPE[lang])}</p>
      <p style="font-size:12px;color:#475569">${escapeHtml(`${canonicalPath} · ${LANGUAGE_LABEL[lang]}`)}</p>
    </div>`;
}

function faqJsonLd(lang: UILanguage): Record<string, unknown> {
  const copy = RECALL_COPY[lang];
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: LANGUAGE_META[lang].htmlLang,
    mainEntity: [
      [copy.faqQ1, copy.faqA1],
      [copy.faqQ2, copy.faqA2],
      [copy.faqQ3, copy.faqA3],
    ].map(([q, a]) => ({
      '@type': 'Question',
      name: q,
      acceptedAnswer: { '@type': 'Answer', text: a },
    })),
  };
}

function recallAlternates(origin: string, suffix: string): Alternates {
  return indexableAlternatesForSuffix(origin, suffix);
}

const TITLE_TEMPLATE: Record<UILanguage, (product: string, model: string) => string> = {
  ko: (product, model) => `${product}${model ? ` ${model}` : ''} 리콜 정보 — 위해 내용·조치·원문 출처 | 82OPEN`,
  en: (product, model) => `${product}${model ? ` ${model}` : ''} recall — hazard, remedy and official source | 82OPEN`,
  ja: (product, model) => `${product}${model ? ` ${model}` : ''} のリコール情報 — 危険内容・措置・原文出典 | 82OPEN`,
  zh: (product, model) => `${product}${model ? ` ${model}` : ''} 召回信息 — 危害、处理措施与官方来源 | 82OPEN`,
  es: (product, model) => `${product}${model ? ` ${model}` : ''}: retirada del mercado — riesgo, medidas y fuente oficial | 82OPEN`,
  de: (product, model) => `${product}${model ? ` ${model}` : ''}: Rückruf — Gefahr, Maßnahmen und offizielle Quelle | 82OPEN`,
};

const DESCRIPTION_TEMPLATE: Record<UILanguage, (record: RecallRecord, summary: string) => string> = {
  ko: (record, summary) =>
    `${record.publishedAt} ${SOURCE_LABEL[record.source]} 공표. ${summary} 모델·바코드 대조표와 공식 원문 링크, 소비자 조치 안내.`,
  en: (record, summary) =>
    `Published ${record.publishedAt} by ${SOURCE_LABEL[record.source]}. ${summary} Model and barcode checklist, official source link and consumer action.`,
  ja: (record, summary) =>
    `${record.publishedAt} に ${SOURCE_LABEL[record.source]} が公表。${summary} 型番・バーコード对照表と公式原文リンク、消費者向け措置。`,
  zh: (record, summary) =>
    `${record.publishedAt} 由 ${SOURCE_LABEL[record.source]} 公布。${summary} 型号与条码对照表、官方原文链接与消费者处理建议。`,
  es: (record, summary) =>
    `Publicado el ${record.publishedAt} por ${SOURCE_LABEL[record.source]}. ${summary} Tabla de modelo y código de barras, enlace a la fuente oficial y qué debe hacer el consumidor.`,
  de: (record, summary) =>
    `Veröffentlicht am ${record.publishedAt} von ${SOURCE_LABEL[record.source]}. ${summary} Modell- und Barcode-Abgleich, Link zur offiziellen Quelle und Hinweise für Verbraucher.`,
};

/**
 * Does this recall have a body that is genuinely Korean — either the Korean
 * registry published it in Korean (safetykorea, car.go.kr) or a Korean
 * translation draft has been stored? Foreign-registry alerts (EU, CPSC, Canada,
 * FDA, UK, NHTSA) without a Korean translation would only repeat their English
 * source text under the Korean URL.
 */
export function recallHasKoreanBody(record: RecallRecord): boolean {
  if (record.sourceLanguage === 'ko') return true;
  if (record.source === 'kr_safetykorea' || record.source === 'kr_car') return true;
  return Boolean(record.translations?.ko?.title);
}

/**
 * hreflang graph for an alert whose Korean URL is a duplicate of the English one:
 * only the English page is advertised, and x-default points at it.
 */
function englishRecallAlternates(origin: string, suffix: string): Alternates {
  const englishPath = pathIn('en', suffix);
  return languagesForPath(origin, { en: englishPath }, englishPath);
}

/** One recall detail page (`/recall/:id`, `/:lang/recall/:id`). */
export function recallPageMeta(
  record: RecallRecord,
  lang: UILanguage,
  origin: string,
  related: RecallRecord[] = []
): PageMeta {
  const copy = RECALL_COPY[lang];
  const text = localizedRecall(record, lang);
  const suffix = `/recall/${encodeURIComponent(record.recallId)}`;
  // A foreign-registry alert with no Korean translation stays readable at
  // `/recall/:id` (HTTP 200) but is the same document as `/en/recall/:id`: it
  // is noindex, canonicalises to the English page and leaves the sitemap.
  const koreanBody = recallHasKoreanBody(record);
  const koreanDuplicate = lang === 'ko' && !koreanBody;
  const canonical = koreanDuplicate
    ? `${origin}${pathIn('en', suffix)}`
    : `${origin}${pathIn(lang, suffix)}`;
  const productName = record.product.name || text.title;
  const title = clip(TITLE_TEMPLATE[lang](productName, record.product.model || ''), 115);
  const description = clip(DESCRIPTION_TEMPLATE[lang](record, text.summary), 300);
  const keywords = recallKeywords(record);
  const tagChips = recallTagChips(record, lang);
  const tagIndexBase = `${origin}${pathIn(lang, '/recall')}`;
  const tagListHtml = tagChips.length
    ? `<section style="margin-top:22px"><h2 style="font-size:17px;margin:0 0 8px">${escapeHtml(
        copy.tagsTitle
      )}</h2><ul style="list-style:none;padding:0;display:flex;flex-wrap:wrap;gap:6px">${tagChips
        .map(
          (chip) =>
            `<li style="border:1px solid #cbd5e1;border-radius:999px;padding:2px 9px;font-size:12px">${
              chip.query
                ? `<a href="${escapeHtml(`${tagIndexBase}?q=${encodeURIComponent(chip.query)}`)}" style="color:#1d4ed8;text-decoration:none">${escapeHtml(
                    chip.label
                  )}</a>`
                : escapeHtml(chip.label)
            }</li>`
        )
        .join('')}</ul></section>`
    : '';

  // The notice is an article about a recalled product, not a listing for it. A
  // Product entity here made Search Console report the page as an invalid product
  // snippet [WNC-10030322] (no offers, no review, and none can exist — nothing is
  // sold), so the product is described as the article's subject instead.
  const productSubject: Record<string, unknown> = {
    '@type': 'Thing',
    name: productName,
    sameAs: [record.sourceUrl],
    identifier: [
      record.product.model
        ? { '@type': 'PropertyValue', propertyID: 'MPN', value: record.product.model }
        : null,
      record.product.barcode && record.product.barcode.length <= 14
        ? { '@type': 'PropertyValue', propertyID: 'GTIN', value: record.product.barcode }
        : null,
    ].filter(Boolean),
  };

  const articleLd: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    '@id': `${canonical}#article`,
    headline: clip(text.title, 110),
    description: description,
    inLanguage: LANGUAGE_META[lang].htmlLang,
    datePublished: isoDateTime(record.publishedAt),
    dateModified: isoDateTime(record.publishedAt),
    articleSection: lang === 'ko' ? '제품 리콜' : 'Product recall',
    url: canonical,
    mainEntityOfPage: canonical,
    isAccessibleForFree: true,
    about: productSubject,
    image: record.product.images.filter((img) => img.url.startsWith('https://')).slice(0, 4).map((img) => img.url),
    author: {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: SITE_NAME,
      url: origin,
    },
    citation: [record.sourceUrl],
    isBasedOn: record.sourceUrl,
    keywords: keywords.join(', '),
    publisher: {
      '@type': 'Organization',
      '@id': `${origin}/#organization`,
      name: SITE_NAME,
      url: origin,
    },
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '82OPEN', item: `${origin}${pathIn(lang, '')}` },
      { '@type': 'ListItem', position: 2, name: copy.indexLink, item: `${origin}${pathIn(lang, '/recall')}` },
      { '@type': 'ListItem', position: 3, name: text.title, item: canonical },
    ],
  };

  const relatedLinks = related
    .filter((item) => item.recallId !== record.recallId)
    .slice(0, 6)
    .map(
      (item) =>
        `<li><a href="${escapeHtml(
          `${origin}${pathIn(lang, `/recall/${encodeURIComponent(item.recallId)}`)}`
        )}">${escapeHtml(localizedRecall(item, lang).title)}</a> — ${escapeHtml(item.publishedAt)}</li>`
    )
    .join('');

  const noscriptHtml = `
    ${detailNoscript(record, lang, origin, tagListHtml)}
    ${
      relatedLinks
        ? `<div style="max-width:820px;margin:0 auto;padding:0 20px 32px;font-family:system-ui,sans-serif"><h2 style="font-size:17px">${escapeHtml(
            copy.relatedTitle
          )}</h2><ul>${relatedLinks}</ul></div>`
        : ''
    }`;

  return {
    lang,
    title,
    description,
    canonical,
    alternates: koreanBody ? recallAlternates(origin, suffix) : englishRecallAlternates(origin, suffix),
    robots: koreanDuplicate
      ? 'noindex, follow'
      : isIndexableLanguage(lang)
      ? 'index, follow, max-image-preview:large'
      : 'noindex, follow',
    ogType: 'article',
    image: record.product.images.find((img) => img.url.startsWith('https://'))?.url,
    keywords,
    jsonLd: [articleLd, faqJsonLd(lang), breadcrumbLd],
    noscriptHtml,
  };
}

const INDEX_TITLE: Record<UILanguage, string> = {
  ko: '세계 제품 리콜 정보 — EU·미국·한국 공표 원문 | 82OPEN',
  en: 'Global product recalls — official EU, US and Korean notices | 82OPEN',
  ja: '世界の製品リコール情報 — EU・米国・韓国の公式発表 | 82OPEN',
  zh: '全球产品召回信息 — 欧盟、美国、韩国官方公告 | 82OPEN',
  es: 'Retiradas de productos en el mundo — avisos oficiales | 82OPEN',
  de: 'Produktrückrufe weltweit — offizielle Hinweise | 82OPEN',
};

/**
 * The recall index (`/recall`, `/:lang/recall`).
 *
 * Server-rendered with one page of real links, a numbered pagination block and
 * facet links, so a crawler and a reader without JavaScript can both walk to
 * every alert. Before this, only the first 40 of 177 were in the HTML.
 */
export function recallIndexMeta(
  records: RecallRecord[],
  lang: UILanguage,
  origin: string,
  options: { page?: number; perPage?: number; filter?: RecallFilter; facets?: RecallFacets } = {}
): PageMeta {
  const copy = RECALL_COPY[lang];
  const perPage = Math.min(Math.max(options.perPage || RECALL_PAGE_SIZE, 1), 200);
  const total = records.length;
  const pages = Math.max(1, Math.ceil(total / perPage));
  const page = Math.min(Math.max(options.page || 1, 1), pages);
  const pageRecords = records.slice((page - 1) * perPage, page * perPage);
  const indexBase = `${origin}${pathIn(lang, '/recall')}`;
  const pageUrl = (n: number) => (n <= 1 ? indexBase : `${indexBase}?page=${n}`);
  const canonical = pageUrl(page);
  const facet = options.filter || {};

  const items = pageRecords
    .map(
      (record) =>
        `<li><a href="${escapeHtml(
          `${indexBase}/${encodeURIComponent(record.recallId)}`
        )}">${escapeHtml(localizedRecall(record, lang).title)}</a> — ${escapeHtml(
          record.publishedAt
        )} · ${escapeHtml(SOURCE_LABEL[record.source])}${
          record.product.brand ? ` · ${escapeHtml(record.product.brand)}` : ''
        }${record.product.model ? ` · ${escapeHtml(record.product.model)}` : ''}</li>`
    )
    .join('');

  // Facet links: same page, one query parameter. A facet with 0 matches is not
  // printed, so a crawler never follows a link into an empty list.
  const activeFacet = facet as Record<string, string | undefined>;
  const facetLinks = options.facets
    ? [
        ...options.facets.groups.map((item) => ({
          param: 'group',
          ...item,
          label: labelIn(recallGroupLabel(item.key), lang),
        })),
        ...options.facets.sources.map((item) => ({ param: 'source', ...item })),
        ...options.facets.keywords.map((item) => ({
          param: 'keyword',
          ...item,
          label: labelIn(recallKeywordLabel(item.key), lang),
        })),
        ...options.facets.risks.map((item) => ({ param: 'risk', ...item })),
      ]
        .filter((item) => item.count > 0 && item.key !== activeFacet[item.param])
        .slice(0, 24)
        .map(
          (item) =>
            `<li><a href="${escapeHtml(
              `${indexBase}?${item.param}=${encodeURIComponent(item.key)}`
            )}">${escapeHtml(item.label)} (${item.count})</a></li>`
        )
        .join('')
    : '';

  const pagination = Array.from({ length: pages }, (_, i) => i + 1)
    .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 2)
    .map((n) =>
      n === page
        ? `<strong>${n}</strong>`
        : n === page - 1 || n === page + 1 || n === 1 || n === pages
        ? `<a href="${escapeHtml(pageUrl(n))}">${n}</a>`
        : `<span>…</span>`
    )
    .filter((value, i, all) => !(value === '<span>…</span>' && all[i - 1] === '<span>…</span>'))
    .join(' ');

  const recordWord = lang === 'ko' ? '건' : 'alerts';
  const keywordLang = lang === 'ko' ? 'ko' : 'en';
  const indexKeywords = Array.from(
    new Set([
      ...(lang === 'ko'
        ? ['제품 리콜', '리콜 조회', '자동차 리콜', '리콜 통계', '소비자 안전']
        : ['product recall', 'recall search', 'vehicle recall', 'recall statistics', 'consumer safety']),
      ...(options.facets?.groups || []).slice(0, 10).map((item) => recallGroupLabel(item.key)[keywordLang]),
      ...(options.facets?.keywords || []).slice(0, 12).map((item) => recallKeywordLabel(item.key)[keywordLang]),
    ])
  ).slice(0, 30);
  const noscriptHtml = `
    <div style="max-width:820px;margin:0 auto;padding:32px 20px;font-family:system-ui,-apple-system,'Noto Sans KR',sans-serif;line-height:1.65;color:#0f172a">
      <p style="font-size:12px;color:#475569;margin:0 0 6px">${escapeHtml(SITE_NAME)} · ${escapeHtml(copy.eyebrow)}</p>
      <h1 style="font-size:26px;margin:0 0 10px">${escapeHtml(copy.indexTitle)}</h1>
      <p>${escapeHtml(copy.indexDescription)}</p>
      <p style="font-size:12px;color:#475569">${total} ${escapeHtml(recordWord)} · ${page}/${pages}</p>
      ${items ? `<ul>${items}</ul>` : `<p>${escapeHtml(copy.empty)}</p>`}
      ${pagination ? `<nav style="margin:16px 0" aria-label="Pagination">${pagination}</nav>` : ''}
      ${facetLinks ? `<h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.filterTitle)}</h2><ul>${facetLinks}</ul>` : ''}
      ${p1Links(lang, origin)}
      <p style="font-size:12px;color:#475569">${escapeHtml(LICENCE_SCOPE[lang])}</p>
    </div>`;

  return {
    lang,
    title: clip(
      page > 1
        ? `${INDEX_TITLE[lang]} (${page}/${pages})`
        : INDEX_TITLE[lang],
      110
    ),
    description: clip(copy.indexDescription, 300),
    canonical,
    alternates: recallAlternates(origin, '/recall'),
    robots: isIndexableLanguage(lang) ? 'index, follow, max-image-preview:large' : 'noindex, follow',
    ogType: 'website',
    keywords: indexKeywords,
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        '@id': `${canonical}#collection`,
        url: canonical,
        name: INDEX_TITLE[lang],
        description: copy.indexDescription,
        inLanguage: LANGUAGE_META[lang].htmlLang,
        isAccessibleForFree: true,
        isPartOf: { '@id': `${origin}/#website` },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: copy.indexLink,
        numberOfItems: total,
        itemListElement: pageRecords.map((record, index) => ({
          '@type': 'ListItem',
          position: (page - 1) * perPage + index + 1,
          url: `${indexBase}/${encodeURIComponent(record.recallId)}`,
          name: localizedRecall(record, lang).title,
        })),
      },
    ],
    noscriptHtml,
  };
}

/** Brand hub (`/recall/brand/:key`) and model hub (`/recall/model/:key`). */
export function recallHubMeta(
  kind: 'brand' | 'model',
  key: string,
  records: RecallRecord[],
  lang: UILanguage,
  origin: string
): PageMeta {
  const copy = RECALL_COPY[lang];
  const suffix = `/recall/${kind}/${encodeURIComponent(key)}`;
  const canonical = `${origin}${pathIn(lang, suffix)}`;
  // The hub is titled with the name the alert published, not the URL key: a tab
  // reading "brand hub: smiffy-s" is a slug, not a brand.
  const displayName =
    (kind === 'brand' ? records[0]?.product.brand : records[0]?.product.model) || key;
  const heading =
    kind === 'brand'
      ? `${copy.brandHubTitle}: ${displayName}`
      : `${copy.modelHubTitle}: ${displayName}`;
  const description = kind === 'brand' ? copy.brandHubDesc : copy.modelHubDesc;

  const items = records
    .slice(0, 100)
    .map(
      (record) =>
        `<li><a href="${escapeHtml(
          `${origin}${pathIn(lang, `/recall/${encodeURIComponent(record.recallId)}`)}`
        )}">${escapeHtml(localizedRecall(record, lang).title)}</a> — ${escapeHtml(record.publishedAt)}</li>`
    )
    .join('');

  return {
    lang,
    title: clip(`${heading} | 82OPEN`, 110),
    description: clip(`${description} 82OPEN.`, 300),
    canonical,
    alternates: recallAlternates(origin, suffix),
    // A one- or two-alert hub is an alias page, not a topic: it stays reachable
    // and linked but is never indexed, and the sitemap skips it.
    robots:
      records.length >= RECALL_HUB_MIN_RECORDS && isIndexableLanguage(lang)
        ? 'index, follow, max-image-preview:large'
        : 'noindex, follow',
    ogType: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        url: canonical,
        name: heading,
        description,
        inLanguage: LANGUAGE_META[lang].htmlLang,
        isAccessibleForFree: true,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: records.length,
          itemListElement: records.slice(0, 100).map((record, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            url: `${origin}${pathIn(lang, `/recall/${encodeURIComponent(record.recallId)}`)}`,
            name: localizedRecall(record, lang).title,
          })),
        },
      },
    ],
    noscriptHtml: `
      <div style="max-width:820px;margin:0 auto;padding:32px 20px;font-family:system-ui,sans-serif;line-height:1.65">
        <h1 style="font-size:24px;margin:0 0 10px">${escapeHtml(heading)}</h1>
        <p>${escapeHtml(description)}</p>
        ${items ? `<ul>${items}</ul>` : `<p>${escapeHtml(copy.empty)}</p>`}
        <p><a href="${escapeHtml(`${origin}${pathIn(lang, '/recall')}`)}">${escapeHtml(copy.indexLink)}</a></p>
        ${p1Links(lang, origin)}
      </div>`,
  };
}

/** Sitemap suffixes for every recall page family that has content. */
export function recallSitemapEntries(
  records: RecallRecord[]
): Array<{ suffix: string; lastmod: string; changefreq: string; priority: string; languages?: UILanguage[] }> {
  const entries: Array<{
    suffix: string;
    lastmod: string;
    changefreq: string;
    priority: string;
    languages?: UILanguage[];
  }> = [{ suffix: '/recall', lastmod: new Date().toISOString().slice(0, 10), changefreq: 'daily', priority: '0.9' }];
  const brandKeys = new Map<string, number>();
  const modelKeys = new Map<string, number>();
  for (const record of records) {
    // Only alerts with a Korean body get a Korean URL in the sitemap. A foreign
    // alert with no Korean translation is listed once, in English — the same
    // page its Korean URL canonicalises to.
    entries.push({
      suffix: `/recall/${encodeURIComponent(record.recallId)}`,
      lastmod: record.publishedAt || new Date().toISOString().slice(0, 10),
      changefreq: 'monthly',
      priority: '0.8',
      languages: recallHasKoreanBody(record) ? ['ko', 'en'] : ['en'],
    });
    if (record.product.brand) {
      const key = slugKey(record.product.brand);
      brandKeys.set(key, (brandKeys.get(key) || 0) + 1);
    }
    for (const token of record.product.models?.length ? record.product.models : modelTokens(record.product.model || '')) {
      const key = slugKey(token);
      if (!key) continue;
      modelKeys.set(key, (modelKeys.get(key) || 0) + 1);
    }
  }
  // Only hubs that can stand on their own enter the sitemap: a page carrying one
  // or two alerts is an alias, and 132 of them were 20% of everything Google was
  // asked to crawl here.
  for (const [key, count] of Array.from(brandKeys.entries())) {
    if (count < RECALL_HUB_MIN_RECORDS) continue;
    entries.push({ suffix: `/recall/brand/${encodeURIComponent(key)}`, lastmod: new Date().toISOString().slice(0, 10), changefreq: 'weekly', priority: '0.6' });
  }
  for (const [key, count] of Array.from(modelKeys.entries())) {
    if (count < RECALL_HUB_MIN_RECORDS) continue;
    entries.push({ suffix: `/recall/model/${encodeURIComponent(key)}`, lastmod: new Date().toISOString().slice(0, 10), changefreq: 'weekly', priority: '0.6' });
  }
  return entries;
}

/** Same key the route uses, so a sitemap URL always resolves. */
export function slugKey(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9가-힣]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80);
}

/** Recall block for a product dossier page (server-rendered noscript part). */
export function productRecallNoscript(
  recalls: ProductRecallSummary[],
  lang: UILanguage,
  origin: string
): string {
  if (!recalls.length) return '';
  const copy = RECALL_COPY[lang];
  const items = recalls
    .slice(0, 8)
    .map(
      (entry) =>
        `<li><a href="${escapeHtml(
          `${origin}${pathIn(lang, `/recall/${encodeURIComponent(entry.recallId)}`)}`
        )}">${escapeHtml(entry.headline)}</a> — ${escapeHtml(entry.publishedAt)}${
          entry.matchState === 'probable' ? ` (${escapeHtml(copy.onProductVerify)})` : ''
        }</li>`
    )
    .join('');
  return `
    <div style="margin-top:24px;border-top:1px solid #e2e8f0;padding-top:14px">
      <h2 style="font-size:17px;margin:0 0 8px">${escapeHtml(copy.onProductTitle)} (${recalls.length})</h2>
      <ul>${items}</ul>
      <p style="font-size:12px"><a href="${escapeHtml(`${origin}${pathIn(lang, '/recall')}`)}">${escapeHtml(
        copy.indexLink
      )}</a></p>
    </div>`;
}

export { SITE_ORIGIN };
