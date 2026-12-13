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
import { escapeHtml, isoDateTime, languagesForPath, type PageMeta } from './seo';
import { RECALL_COPY } from '../src/data/recallCopy';
import { SITE_NAME, SITE_ORIGIN, LICENCE_SCOPE } from '../src/data/siteConfig';
import type { ProductRecallSummary } from './ingest/store';

const LANGUAGE_LABEL: Record<UILanguage, string> = {
  ko: '한국어',
  en: 'English',
  ja: '日本語',
  zh: '中文',
  es: 'Español',
  de: 'Deutsch',
};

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
  openfda: 'openFDA',
  kr_safetykorea: '제품안전정보센터 (safetykorea.kr)',
};

function detailNoscript(record: RecallRecord, lang: UILanguage, origin: string): string {
  const copy = RECALL_COPY[lang];
  const text = localizedRecall(record, lang);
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
      <h2 style="font-size:17px;margin-top:22px">${escapeHtml(copy.faqTitle)}</h2>
      <ul>${faq}</ul>
      <p><a href="${escapeHtml(`${origin}${pathIn(lang, '/recall')}`)}">${escapeHtml(copy.indexLink)}</a>${
        record.match.dossierId
          ? ` · <a href="${escapeHtml(`${origin}${pathIn(lang, `/p/${encodeURIComponent(record.match.dossierId)}`)}`)}">${escapeHtml(
              copy.matchedDossier
            )}</a>`
          : ''
      }</p>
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

function recallAlternates(origin: string, suffix: string) {
  const paths: Record<UILanguage, string> = {} as Record<UILanguage, string>;
  for (const lang of UI_LANGUAGES) paths[lang] = pathIn(lang, suffix);
  return languagesForPath(origin, paths);
}

const TITLE_TEMPLATE: Record<UILanguage, (product: string, model: string) => string> = {
  ko: (product, model) => `${product}${model ? ` ${model}` : ''} 리콜 정보 — 위해 내용·조치·원문 출처 | 82SHOPS`,
  en: (product, model) => `${product}${model ? ` ${model}` : ''} recall — hazard, remedy and official source | 82SHOPS`,
  ja: (product, model) => `${product}${model ? ` ${model}` : ''} のリコール情報 — 危険内容・措置・原文出典 | 82SHOPS`,
  zh: (product, model) => `${product}${model ? ` ${model}` : ''} 召回信息 — 危害、处理措施与官方来源 | 82SHOPS`,
  es: (product, model) => `${product}${model ? ` ${model}` : ''}: retirada del mercado — riesgo, medidas y fuente oficial | 82SHOPS`,
  de: (product, model) => `${product}${model ? ` ${model}` : ''}: Rückruf — Gefahr, Maßnahmen und offizielle Quelle | 82SHOPS`,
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
  const canonical = `${origin}${pathIn(lang, suffix)}`;
  const productName = record.product.name || text.title;
  const title = clip(TITLE_TEMPLATE[lang](productName, record.product.model || ''), 115);
  const description = clip(DESCRIPTION_TEMPLATE[lang](record, text.summary), 300);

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
      name: '82SHOPS',
      url: origin,
    },
    citation: [record.sourceUrl],
    isBasedOn: record.sourceUrl,
    publisher: {
      '@type': 'Organization',
      name: '82SHOPS',
      url: origin,
    },
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '82SHOPS', item: `${origin}${pathIn(lang, '')}` },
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
    ${detailNoscript(record, lang, origin)}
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
    alternates: recallAlternates(origin, suffix),
    robots: 'index, follow, max-image-preview:large',
    ogType: 'article',
    image: record.product.images.find((img) => img.url.startsWith('https://'))?.url,
    jsonLd: [articleLd, faqJsonLd(lang), breadcrumbLd],
    noscriptHtml,
  };
}

const INDEX_TITLE: Record<UILanguage, string> = {
  ko: '세계 제품 리콜 정보 — EU·미국·한국 공표 원문 | 82SHOPS',
  en: 'Global product recalls — official EU, US and Korean notices | 82SHOPS',
  ja: '世界の製品リコール情報 — EU・米国・韓国の公式発表 | 82SHOPS',
  zh: '全球产品召回信息 — 欧盟、美国、韩国官方公告 | 82SHOPS',
  es: 'Retiradas de productos en el mundo — avisos oficiales | 82SHOPS',
  de: 'Produktrückrufe weltweit — offizielle Hinweise | 82SHOPS',
};

/** The recall index (`/recall`, `/:lang/recall`). */
export function recallIndexMeta(records: RecallRecord[], lang: UILanguage, origin: string): PageMeta {
  const copy = RECALL_COPY[lang];
  const canonical = `${origin}${pathIn(lang, '/recall')}`;

  const items = records
    .slice(0, 40)
    .map(
      (record) =>
        `<li><a href="${escapeHtml(
          `${canonical}/${encodeURIComponent(record.recallId)}`
        )}">${escapeHtml(localizedRecall(record, lang).title)}</a> — ${escapeHtml(
          record.publishedAt
        )} · ${escapeHtml(SOURCE_LABEL[record.source])}</li>`
    )
    .join('');

  const noscriptHtml = `
    <div style="max-width:820px;margin:0 auto;padding:32px 20px;font-family:system-ui,-apple-system,'Noto Sans KR',sans-serif;line-height:1.65;color:#0f172a">
      <p style="font-size:12px;color:#475569;margin:0 0 6px">${escapeHtml(SITE_NAME)} · ${escapeHtml(copy.eyebrow)}</p>
      <h1 style="font-size:26px;margin:0 0 10px">${escapeHtml(copy.indexTitle)}</h1>
      <p>${escapeHtml(copy.indexDescription)}</p>
      ${items ? `<ul>${items}</ul>` : `<p>${escapeHtml(copy.empty)}</p>`}
      <p style="font-size:12px;color:#475569">${escapeHtml(LICENCE_SCOPE[lang])}</p>
    </div>`;

  return {
    lang,
    title: clip(INDEX_TITLE[lang], 110),
    description: clip(copy.indexDescription, 300),
    canonical,
    alternates: recallAlternates(origin, '/recall'),
    robots: 'index, follow, max-image-preview:large',
    ogType: 'website',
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
        numberOfItems: records.length,
        itemListElement: records.slice(0, 40).map((record, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          url: `${canonical}/${encodeURIComponent(record.recallId)}`,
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
  const heading =
    kind === 'brand'
      ? `${copy.brandHubTitle}: ${key}`
      : `${copy.modelHubTitle}: ${key}`;
  const description = kind === 'brand' ? copy.brandHubDesc : copy.modelHubDesc;

  const items = records
    .slice(0, 40)
    .map(
      (record) =>
        `<li><a href="${escapeHtml(
          `${origin}${pathIn(lang, `/recall/${encodeURIComponent(record.recallId)}`)}`
        )}">${escapeHtml(localizedRecall(record, lang).title)}</a> — ${escapeHtml(record.publishedAt)}</li>`
    )
    .join('');

  return {
    lang,
    title: clip(`${heading} | 82SHOPS`, 110),
    description: clip(`${description} 82SHOPS.`, 300),
    canonical,
    alternates: recallAlternates(origin, suffix),
    robots: records.length ? 'index, follow, max-image-preview:large' : 'noindex, follow',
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
          itemListElement: records.slice(0, 40).map((record, index) => ({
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
      </div>`,
  };
}

/** Sitemap suffixes for every recall page family that has content. */
export function recallSitemapEntries(
  records: RecallRecord[]
): Array<{ suffix: string; lastmod: string; changefreq: string; priority: string }> {
  const entries: Array<{ suffix: string; lastmod: string; changefreq: string; priority: string }> = [
    { suffix: '/recall', lastmod: new Date().toISOString().slice(0, 10), changefreq: 'daily', priority: '0.9' },
  ];
  const brandKeys = new Set<string>();
  const modelKeys = new Set<string>();
  for (const record of records) {
    entries.push({
      suffix: `/recall/${encodeURIComponent(record.recallId)}`,
      lastmod: record.publishedAt || new Date().toISOString().slice(0, 10),
      changefreq: 'monthly',
      priority: '0.8',
    });
    if (record.product.brand) brandKeys.add(slugKey(record.product.brand));
    if (record.product.model) modelKeys.add(slugKey(record.product.model));
  }
  for (const key of Array.from(brandKeys).slice(0, 200)) {
    entries.push({ suffix: `/recall/brand/${encodeURIComponent(key)}`, lastmod: new Date().toISOString().slice(0, 10), changefreq: 'weekly', priority: '0.6' });
  }
  for (const key of Array.from(modelKeys).slice(0, 200)) {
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
