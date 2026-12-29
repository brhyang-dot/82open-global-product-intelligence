/**
 * Server-side rendering for the cross-border shopping hazard hub.
 *
 *   /direct-buy                              (ko)   index + filterable table
 *   /en/direct-buy                           (en)
 *   /direct-buy/platform/{slug}              platform hub  (aliexpress, temu, shein)
 *   /direct-buy/substance/{slug}             substance hub (cadmium, lead, phthalate, formaldehyde, nickel)
 *   /direct-buy/category/{slug}              category hub  (jewelry)
 *
 * The body is rendered into the shell's noscript block (the same pattern as the
 * recall and stats pages), so a crawler — or a reader without JavaScript — sees
 * the full seven-field summary table, the explanation and the official source
 * links. Query filter URLs (`?platform=temu`) always canonicalise to the clean
 * hub path, so filtering never creates new addresses for a search engine.
 *
 * Language separation: the Korean page lists every record. An English-language
 * page (en, and the ja/zh/es/de English fallback) lists the English-origin
 * records (EU Safety Gate) by default and keeps the Korean agency records
 * (소비자24) behind an explicit scope toggle (`?englishOnly=0`); when those are
 * included, each one shows an English item name, a “Korean official record”
 * badge and the original Korean name folded into a collapsible line. Every
 * other UI string on those pages is English — no Korean copy leaks through.
 */
import type { UILanguage } from '../src/types';
import { LICENCE_SCOPE, LICENCE_URL, SITE_NAME } from '../src/data/siteConfig';
import { directBuyCopy, type DirectBuyCopy } from '../src/data/directBuyCopy';
import { ENGLISH_ONLY_NOTE } from '../src/data/portalP1Copy';
import {
  directBuyAgencyLabel,
  directBuyCategoryLabel,
  directBuyPlatformLabel,
  directBuyRowItemEn,
  directBuySubstanceLabel,
  type DirectBuyRow,
} from '../src/data/directBuy';
import { LANGUAGE_META, langPrefix } from '../src/i18n/languages';
import {
  escapeHtml,
  indexableAlternatesForSuffix,
  isIndexableLanguage,
  isoDateTime,
  type PageMeta,
} from './seo';
import {
  DIRECT_BUY_HUB_MIN_RECORDS,
  DIRECT_BUY_PAGE_SIZE,
  directBuyCounts,
  directBuyFacets,
  directBuyHubLabel,
  directBuyHubMatches,
  directBuyIndexedHubs,
  filterDirectBuyRows,
  orderDirectBuyRows,
  resolveEnglishOnly,
  type DirectBuyCounts,
  type DirectBuyFacetItem,
  type DirectBuyFacets,
  type DirectBuyFilter,
} from './directBuyData';

const FONT = "system-ui,-apple-system,'Noto Sans KR',sans-serif";
const INK = '#0f172a';
const MUTED = '#475569';
const LINE = '#e2e8f0';
const ACCENT = '#1d4ed8';

function pathIn(lang: UILanguage, suffix: string): string {
  return `${langPrefix(lang)}${suffix}` || '/';
}

function clip(text: string, max: number): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  return clean.length <= max ? clean : `${clean.slice(0, max - 1).trimEnd()}…`;
}

function isKo(lang: UILanguage): boolean {
  return lang === 'ko';
}

function shell(inner: string): string {
  return `<div style="max-width:1120px;margin:0 auto;padding:32px 20px;font-family:${FONT};line-height:1.65;color:${INK}">${inner}</div>`;
}

function sectionTitle(text: string): string {
  return `<h2 style="font-size:17px;margin:26px 0 8px">${escapeHtml(text)}</h2>`;
}

function rowPlatforms(row: DirectBuyRow, lang: UILanguage): string {
  if (!row.platformIds.length) return isKo(lang) ? '미표기' : 'Not stated';
  return row.platformIds
    .slice(0, 3)
    .map((id) => directBuyPlatformLabel(id, lang))
    .join(' · ');
}

function rowSubstances(row: DirectBuyRow, lang: UILanguage): string {
  if (!row.substanceIds.length) return isKo(lang) ? '원문 확인' : 'See source';
  return row.substanceIds
    .slice(0, 4)
    .map((id) => directBuySubstanceLabel(id, lang))
    .join(', ');
}

function rowAgency(row: DirectBuyRow, lang: UILanguage): string {
  if (isKo(lang)) return directBuyAgencyLabel(row.agencyKey, row.agencyPublished, 'ko');
  return directBuyAgencyLabel(row.agencyKey, row.agencyPublished, 'en');
}

/**
 * Product cell. On a Korean page: 품목 + 제품명 as published. On an English
 * page: an English-origin record as published; a Korean agency record with its
 * English item name, a “Korean official record” badge and the original Korean
 * name inside a collapsed `<details>` line.
 */
function rowItemCell(row: DirectBuyRow, lang: UILanguage, copy: DirectBuyCopy): string {
  if (!isKo(lang) && row.originalLang === 'ko') {
    const itemEn = directBuyRowItemEn(row);
    const original = row.productName
      ? `<details style="margin-top:2px"><summary style="cursor:pointer;color:${MUTED};font-size:11px">${escapeHtml(
          copy.originalNameLabel
        )}</summary><span lang="ko" style="color:${MUTED}">${escapeHtml(clip(row.productName, 140))}</span></details>`
      : '';
    return `<strong>${escapeHtml(itemEn || '—')}</strong> <span style="display:inline-block;margin-left:4px;padding:0 6px;border-radius:999px;border:1px solid #cbd5e1;font-size:11px;color:${MUTED};white-space:nowrap">${escapeHtml(
      copy.koreanBadge
    )}</span>${original}`;
  }
  return `<strong>${escapeHtml(row.item || '—')}</strong><br/><span style="color:${MUTED}">${escapeHtml(
    clip(row.productName || '', 64)
  )}</span>`;
}

/** The seven-field GEO summary table — plain HTML, no JS needed. */
function tableHtml(rows: DirectBuyRow[], lang: UILanguage, origin: string, caption: string): string {
  const copy = directBuyCopy(lang);
  const ko = isKo(lang);
  const head = `
    <tr>
      <th scope="col" style="text-align:left;padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(copy.thPlatform)}</th>
      <th scope="col" style="text-align:left;padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(copy.thProduct)}</th>
      <th scope="col" style="text-align:left;padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(copy.thSubstance)}</th>
      <th scope="col" style="text-align:left;padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(copy.thMeasure)}</th>
      <th scope="col" style="text-align:left;padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(copy.thAgency)}</th>
      <th scope="col" style="text-align:left;padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(copy.thDate)}</th>
      <th scope="col" style="text-align:left;padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(copy.thSource)}</th>
    </tr>`;
  const body = rows
    .map((row) => {
      const measure = ko ? row.measure.ko : row.measure.en;
      return `
    <tr>
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(rowPlatforms(row, lang))}</td>
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE};max-width:300px;overflow-wrap:anywhere">${rowItemCell(
        row,
        lang,
        copy
      )}</td>
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE}">${escapeHtml(rowSubstances(row, lang))}</td>
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE};font-variant-numeric:tabular-nums">${escapeHtml(measure)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE};white-space:nowrap">${escapeHtml(rowAgency(row, lang))}</td>
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE};white-space:nowrap">${escapeHtml(row.publishedAt)}</td>
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE};white-space:nowrap"><a href="${escapeHtml(
        row.sourceUrl
      )}" rel="nofollow noopener" style="color:${ACCENT}">${escapeHtml(copy.sourceLink)}</a>${
        row.recallId
          ? ` · <a href="${escapeHtml(`${origin}${pathIn(lang, `/recall/${encodeURIComponent(row.recallId)}`)}`)}" style="color:${ACCENT}">${
              ko ? '리콜 공표' : 'Recall notice'
            }</a>`
          : ''
      }</td>
    </tr>`;
    })
    .join('');
  return `<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:13px">
    <caption style="text-align:left;font-size:12px;color:${MUTED};padding:0 0 6px">${escapeHtml(caption)}</caption>
    <thead>${head}</thead>
    <tbody>${body}</tbody>
  </table></div>`;
}

/** Same query-string rules as the API (`englishOnly=0` is the non-default scope). */
function pageUrl(baseUrl: string, filter: DirectBuyFilter, page: number): string {
  const params = new URLSearchParams();
  if (filter.platform) params.set('platform', filter.platform);
  if (filter.substance) params.set('substance', filter.substance);
  if (filter.category) params.set('category', filter.category);
  if (filter.q) params.set('q', filter.q);
  if (filter.englishOnly === false) params.set('englishOnly', '0');
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `${baseUrl}?${query}` : baseUrl;
}

/** Quick filter chips: platform / substance / category, with global counts. */
function chipHtml(
  facets: DirectBuyFacets,
  filter: DirectBuyFilter,
  lang: UILanguage,
  origin: string,
  baseUrl: string
): string {
  const copy = directBuyCopy(lang);
  const group = (title: string, param: keyof DirectBuyFilter, items: DirectBuyFacetItem[], labeler: (key: string) => string) => {
    if (!items.length) return '';
    const chips = items
      .map((item) => {
        const active = (filter as Record<string, string | undefined>)[param] === item.key;
        const next: DirectBuyFilter = { ...filter, [param]: active ? undefined : item.key };
        const href = pageUrl(baseUrl, next, 1);
        return `<a href="${escapeHtml(href)}" style="display:inline-block;margin:0 6px 6px 0;padding:3px 10px;border-radius:999px;border:1px solid ${
          active ? ACCENT : '#cbd5e1'
        };background:${active ? '#dbeafe' : '#fff'};color:${active ? ACCENT : INK};text-decoration:none;font-size:12px">${escapeHtml(
          labeler(item.key)
        )} <span style="color:${MUTED}">${item.count}</span></a>`;
      })
      .join('');
    return `<div style="margin:4px 0"><span style="display:inline-block;min-width:52px;font-size:12px;color:${MUTED}">${escapeHtml(
      title
    )}</span>${chips}</div>`;
  };
  const allHref = pageUrl(
    baseUrl,
    { ...filter, platform: undefined, substance: undefined, category: undefined, q: undefined },
    1
  );
  return `<nav aria-label="${escapeHtml(isKo(lang) ? '빠른 필터' : 'Quick filters')}" style="margin:12px 0 6px">
    <div style="margin:0 0 4px"><a href="${escapeHtml(allHref)}" style="display:inline-block;padding:3px 10px;border-radius:999px;border:1px solid ${
      !filter.platform && !filter.substance && !filter.category ? ACCENT : '#cbd5e1'
    };color:${ACCENT};text-decoration:none;font-size:12px">${escapeHtml(copy.chipAll)}</a></div>
    ${group(copy.chipPlatform, 'platform', facets.platforms, (key) => directBuyPlatformLabel(key, lang))}
    ${group(copy.chipSubstance, 'substance', facets.substances, (key) => directBuySubstanceLabel(key, lang))}
    ${group(copy.chipCategory, 'category', facets.categories, (key) => directBuyCategoryLabel(key, lang))}
  </nav>`;
}

/**
 * Scope toggle for English-language pages: English-language records only (the
 * default) vs. including the Korean agency records. On the Korean page it
 * renders nothing — everything is listed there.
 */
function scopeToggleHtml(
  counts: DirectBuyCounts,
  filter: DirectBuyFilter,
  lang: UILanguage,
  baseUrl: string
): string {
  if (isKo(lang)) return '';
  const copy = directBuyCopy(lang);
  const englishOnly = filter.englishOnly !== false;
  const englishHref = pageUrl(baseUrl, { ...filter, englishOnly: true }, 1);
  const allHref = pageUrl(baseUrl, { ...filter, englishOnly: false }, 1);
  const link = (href: string, label: string, active: boolean) =>
    `<a href="${escapeHtml(href)}" aria-current="${active ? 'true' : 'false'}" style="display:inline-block;margin:0 6px 6px 0;padding:4px 11px;border-radius:999px;border:1px solid ${
      active ? ACCENT : '#cbd5e1'
    };background:${active ? '#dbeafe' : '#fff'};color:${active ? ACCENT : INK};text-decoration:none;font-size:12px;font-weight:${
      active ? 600 : 400
    }">${escapeHtml(label)}</a>`;
  return `<nav aria-label="${escapeHtml('Record language')}" style="margin:10px 0 2px">${link(
    englishHref,
    copy.scopeEnglish(counts.english),
    englishOnly
  )}${link(allHref, copy.scopeIncludeKorean(counts.korean), !englishOnly)}</nav>`;
}

function hubLinksHtml(rows: DirectBuyRow[], lang: UILanguage, origin: string, activeKey?: string): string {
  const copy = directBuyCopy(lang);
  const hubs = directBuyIndexedHubs(rows);
  if (!hubs.length) return '';
  const items = hubs
    .filter((hub) => `${hub.kind}:${hub.key}` !== activeKey)
    .map(
      (hub) =>
        `<a href="${escapeHtml(
          `${origin}${pathIn(lang, `/direct-buy/${hub.kind}/${hub.key}`)}`
        )}" style="display:inline-block;margin:0 8px 6px 0;color:${ACCENT};font-size:13px">${escapeHtml(
          directBuyHubLabel(hub.kind, hub.key, lang)
        )} <span style="color:${MUTED}">(${hub.count})</span></a>`
    )
    .join('');
  return items ? `${sectionTitle(copy.hubOthersTitle)}<div>${items}</div>` : '';
}

function faqHtml(lang: UILanguage): string {
  const copy = directBuyCopy(lang);
  return `${sectionTitle(copy.faqTitle)}<dl>${copy.faq
    .map(
      (item) =>
        `<dt style="font-weight:600;margin-top:10px">${escapeHtml(item.q)}</dt><dd style="margin:4px 0 0;color:${MUTED}">${escapeHtml(
          item.a
        )}</dd>`
    )
    .join('')}</dl>`;
}

function datasetJsonLd(
  rows: DirectBuyRow[],
  lang: UILanguage,
  origin: string,
  canonical: string,
  name: string,
  description: string
): Record<string, unknown> {
  const dates = rows.map((row) => row.publishedAt).filter(Boolean).sort();
  const copy = directBuyCopy(lang);
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${canonical}#dataset`,
    name,
    description,
    url: canonical,
    inLanguage: LANGUAGE_META[lang].htmlLang,
    isAccessibleForFree: true,
    license: LICENCE_URL,
    creator: { '@type': 'Organization', '@id': `${origin}/#organization`, name: SITE_NAME, url: origin },
    temporalCoverage: dates.length ? `${dates[0]}/${dates[dates.length - 1]}` : undefined,
    dateModified: dates.length ? isoDateTime(dates[dates.length - 1]) : undefined,
    size: `${rows.length}`,
    variableMeasured: [
      copy.thPlatform,
      copy.thProduct,
      copy.thSubstance,
      copy.thMeasure,
      copy.thAgency,
      copy.thDate,
      copy.thSource,
    ],
  };
}

/** One ItemList entry name, in the page language only (no Korean on English pages). */
function listItemName(row: DirectBuyRow, lang: UILanguage): string {
  const ko = isKo(lang);
  const measure = ko ? row.measure.ko : row.measure.en;
  if (!ko && row.originalLang === 'ko') {
    return clip(
      `${rowPlatforms(row, lang)} · ${directBuyRowItemEn(row)} — ${rowSubstances(row, lang)} · ${measure}`,
      160
    );
  }
  return clip(
    `${rowPlatforms(row, lang)} · ${row.item} ${row.productName} — ${rowSubstances(row, lang)} · ${measure}`,
    160
  );
}

function itemListJsonLd(rows: DirectBuyRow[], lang: UILanguage, name: string): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: rows.length,
    itemListElement: rows.map((row, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: listItemName(row, lang),
      url: row.sourceUrl,
    })),
  };
}

function faqJsonLd(lang: UILanguage): Record<string, unknown> {
  const copy = directBuyCopy(lang);
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    inLanguage: LANGUAGE_META[lang].htmlLang,
    mainEntity: copy.faq.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };
}

/**
 * `/direct-buy` and `/:lang/direct-buy`.
 *
 * `rows` is the full direct-buy set (for facets, hubs and the sitemap graph);
 * the filter is applied here so the index and the API answer identically.
 */
export function directBuyIndexMeta(
  rows: DirectBuyRow[],
  lang: UILanguage,
  origin: string,
  options: { page?: number; perPage?: number; filter?: DirectBuyFilter; facets?: DirectBuyFacets } = {}
): PageMeta {
  const copy = directBuyCopy(lang);
  const suffix = '/direct-buy';
  const canonical = `${origin}${pathIn(lang, suffix)}`;
  const baseUrl = canonical;
  const ko = isKo(lang);
  const englishOnly = resolveEnglishOnly(lang, options.filter?.englishOnly);
  const filter: DirectBuyFilter = ko
    ? { ...(options.filter || {}), englishOnly: undefined }
    : { ...(options.filter || {}), englishOnly };
  const englishOnlyNote = ENGLISH_ONLY_NOTE[lang];

  // The scope decides which records are on the page: Korean lists everything;
  // an English page lists English-origin records unless it was asked to
  // include the Korean agency rows.
  const scopeRows = englishOnly ? rows.filter((row) => row.originalLang === 'en') : rows;
  const counts = directBuyCounts(rows);
  const filtered = filterDirectBuyRows(rows, filter);
  const ordered = orderDirectBuyRows(filtered, lang);
  const facets = ko ? options.facets || directBuyFacets(rows) : directBuyFacets(scopeRows);
  const perPage = Math.min(Math.max(options.perPage || DIRECT_BUY_PAGE_SIZE, 1), 200);
  const pages = Math.max(1, Math.ceil(ordered.length / perPage));
  const page = Math.min(Math.max(options.page || 1, 1), pages);
  const pageRows = ordered.slice((page - 1) * perPage, page * perPage);

  const pagination =
    pages > 1
      ? `<nav aria-label="Pagination" style="margin:14px 0;font-size:13px">${Array.from({ length: pages }, (_, i) => i + 1)
          .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 2)
          .map((n) =>
            n === page
              ? `<strong style="padding:0 4px">${n}</strong>`
              : `<a href="${escapeHtml(pageUrl(baseUrl, filter, n))}" style="padding:0 4px;color:${ACCENT}">${n}</a>`
          )
          .join(' ')}</nav>`
      : '';

  const inner = `
    <p style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:${MUTED};margin:0 0 6px">${escapeHtml(
      SITE_NAME
    )} · ${escapeHtml(copy.eyebrow)}</p>
    <h1 style="font-size:26px;margin:0 0 6px">${escapeHtml(copy.indexTitle)}</h1>
    <p style="font-size:15px;font-weight:600;color:${ACCENT};margin:0 0 10px">${escapeHtml(copy.subtitle)}</p>
    <p style="font-size:14px;color:${MUTED};margin:0 0 12px">${escapeHtml(copy.summaryLine)}</p>
    ${
      englishOnlyNote
        ? `<p style="font-size:12px;color:#92400e;margin:0 0 10px">${escapeHtml(englishOnlyNote)}</p>`
        : ''
    }
    ${chipHtml(facets, filter, lang, origin, baseUrl)}
    ${scopeToggleHtml(counts, filter, lang, baseUrl)}
    <p style="font-size:12px;color:${MUTED};margin:6px 0 10px">${escapeHtml(
      copy.scopeLine(pageRows.length, ordered.length, counts.all, counts.english, counts.korean)
    )}</p>
    ${
      pageRows.length
        ? tableHtml(pageRows, lang, origin, copy.tableCaption)
        : `<p>${escapeHtml(copy.empty)}</p>`
    }
    ${pagination}
    ${hubLinksHtml(scopeRows, lang, origin)}
    ${sectionTitle(copy.howToReadTitle)}
    <ul style="font-size:13px;color:${MUTED};padding-left:20px">${copy.howToRead
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join('')}</ul>
    ${sectionTitle(copy.thresholdTitle)}
    <p style="font-size:13px;color:${MUTED}">${escapeHtml(copy.thresholdBody)}</p>
    ${faqHtml(lang)}
    ${sectionTitle(copy.notesTitle)}
    <ul style="font-size:12px;color:${MUTED};padding-left:20px">${copy.notes
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join('')}</ul>
    ${
      copy.sourceLanguageNote
        ? `<p style="font-size:12px;color:${MUTED}">${escapeHtml(copy.sourceLanguageNote)}</p>`
        : ''
    }
    <p style="font-size:12px;color:${MUTED};margin-top:14px">${escapeHtml(copy.vowLine)} <a href="https://vow.ai.kr/ask" rel="noopener" style="color:${ACCENT}">${escapeHtml(
      copy.vowLink
    )}</a></p>
    <p style="font-size:12px;color:${MUTED};margin-top:8px">
      <a href="${escapeHtml(`${origin}${pathIn(lang, '/recall')}`)}" style="color:${ACCENT}">${escapeHtml(copy.recallLink)}</a>
      · <a href="${escapeHtml(`${origin}${pathIn(lang, '/stats')}`)}" style="color:${ACCENT}">${escapeHtml(copy.statsLink)}</a>
      · <a href="${escapeHtml(`${origin}${pathIn(lang, '/check')}`)}" style="color:${ACCENT}">${escapeHtml(copy.checkLink)}</a>
    </p>
    <p style="font-size:12px;color:${MUTED}">${escapeHtml(LICENCE_SCOPE[lang])}</p>`;

  const title = clip(copy.indexPageTitle, 115);
  const description = clip(copy.indexDescription, 300);
  const listRows = pageRows.slice(0, 30);

  return {
    lang,
    title,
    description,
    canonical,
    alternates: indexableAlternatesForSuffix(origin, suffix),
    robots: isIndexableLanguage(lang) ? 'index, follow, max-image-preview:large' : 'noindex, follow',
    ogType: 'website',
    keywords: ko
      ? [
          '해외직구 유해물질',
          '직구 유해물질',
          '테무 유해물질',
          '쉬인 유해물질',
          '알리익스프레스 유해물질',
          '카드뮴',
          '납',
          '프탈레이트',
          '폼알데하이드',
          '니켈',
          '해외직구 안전성 검사',
          '직구 리콜',
          '어린이제품 유해물질',
        ]
      : [
          'direct-buy hazardous substances',
          'Temu toxic test',
          'Shein toxic chemicals',
          'AliExpress safety Korea',
          'cadmium lead phthalate',
          'Korea direct purchase recall',
        ],
    jsonLd: [
      datasetJsonLd(ordered, lang, origin, canonical, copy.indexTitle, description),
      itemListJsonLd(listRows, lang, copy.indexTitle),
      faqJsonLd(lang),
    ],
    noscriptHtml: shell(inner),
  };
}

/**
 * `/direct-buy/{platform|substance|category}/{key}` — hub pages.
 * A hub is indexable only in ko/en and only when it carries at least
 * DIRECT_BUY_HUB_MIN_RECORDS rows (the same gate the sitemap uses).
 * English-language hubs follow the same scope rule as the index.
 */
export function directBuyHubMeta(
  kind: 'platform' | 'substance' | 'category',
  key: string,
  rows: DirectBuyRow[],
  lang: UILanguage,
  origin: string,
  options: { englishOnly?: boolean } = {}
): PageMeta {
  const copy = directBuyCopy(lang);
  const ko = isKo(lang);
  const suffix = `/direct-buy/${kind}/${key}`;
  const canonical = `${origin}${pathIn(lang, suffix)}`;
  const baseUrl = canonical;
  const englishOnly = resolveEnglishOnly(lang, options.englishOnly);
  const filter: DirectBuyFilter = ko ? {} : { englishOnly };
  const matchedAll = directBuyHubMatches(rows, kind, key);
  const scopeRows = englishOnly ? rows.filter((row) => row.originalLang === 'en') : rows;
  const matched = englishOnly ? matchedAll.filter((row) => row.originalLang === 'en') : matchedAll;
  const ordered = orderDirectBuyRows(matched, lang);
  const counts = directBuyCounts(matchedAll);
  const displayName = directBuyHubLabel(kind, key, lang);
  const heading =
    kind === 'platform'
      ? copy.platformHubTitle(displayName)
      : kind === 'substance'
      ? copy.substanceHubTitle(displayName)
      : copy.categoryHubTitle(displayName);
  const lead =
    kind === 'platform'
      ? copy.platformHubLead(displayName, matchedAll.length)
      : kind === 'substance'
      ? copy.substanceHubLead(displayName, matchedAll.length)
      : copy.categoryHubLead(displayName, matchedAll.length);

  const shown = ordered.slice(0, DIRECT_BUY_PAGE_SIZE);
  const pageTitle = clip(`${heading} | 82OPEN`, 115);
  const description = clip(`${lead} ${copy.subtitle} · 82OPEN`, 300);

  const inner = `
    <p style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:${MUTED};margin:0 0 6px">${escapeHtml(
      SITE_NAME
    )} · ${escapeHtml(copy.eyebrow)}</p>
    <h1 style="font-size:26px;margin:0 0 8px">${escapeHtml(heading)}</h1>
    <p style="font-size:14px;color:${MUTED};margin:0 0 12px">${escapeHtml(lead)}</p>
    <p style="font-size:13px;margin:0 0 10px"><a href="${escapeHtml(`${origin}${pathIn(lang, '/direct-buy')}`)}" style="color:${ACCENT}">← ${escapeHtml(
      copy.hubBackToIndex
    )}</a></p>
    ${scopeToggleHtml(counts, filter, lang, baseUrl)}
    <p style="font-size:12px;color:${MUTED};margin:2px 0 8px">${escapeHtml(
      copy.scopeLine(shown.length, ordered.length, counts.all, counts.english, counts.korean)
    )}</p>
    ${
      shown.length
        ? tableHtml(shown, lang, origin, copy.tableCaption)
        : `<p>${escapeHtml(copy.empty)}</p>`
    }
    ${ordered.length > shown.length ? `<p style="font-size:12px;color:${MUTED}">${escapeHtml(copy.showingLine(shown.length, ordered.length))}</p>` : ''}
    ${hubLinksHtml(scopeRows, lang, origin, `${kind}:${key}`)}
    ${sectionTitle(copy.howToReadTitle)}
    <ul style="font-size:13px;color:${MUTED};padding-left:20px">${copy.howToRead
      .slice(0, 3)
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join('')}</ul>
    <p style="font-size:12px;color:${MUTED};margin-top:14px">${escapeHtml(copy.vowLine)} <a href="https://vow.ai.kr/ask" rel="noopener" style="color:${ACCENT}">${escapeHtml(
      copy.vowLink
    )}</a></p>
    <p style="font-size:12px;color:${MUTED};margin-top:8px">
      <a href="${escapeHtml(`${origin}${pathIn(lang, '/recall')}`)}" style="color:${ACCENT}">${escapeHtml(copy.recallLink)}</a>
      · <a href="${escapeHtml(`${origin}${pathIn(lang, '/stats')}`)}" style="color:${ACCENT}">${escapeHtml(copy.statsLink)}</a>
      · <a href="${escapeHtml(`${origin}${pathIn(lang, '/check')}`)}" style="color:${ACCENT}">${escapeHtml(copy.checkLink)}</a>
    </p>
    <p style="font-size:12px;color:${MUTED}">${escapeHtml(LICENCE_SCOPE[lang])}</p>`;

  const indexable = matchedAll.length >= DIRECT_BUY_HUB_MIN_RECORDS && isIndexableLanguage(lang);

  return {
    lang,
    title: pageTitle,
    description,
    canonical,
    alternates: indexableAlternatesForSuffix(origin, suffix),
    robots: indexable ? 'index, follow, max-image-preview:large' : 'noindex, follow',
    ogType: 'website',
    jsonLd: [
      datasetJsonLd(ordered, lang, origin, canonical, heading, description),
      itemListJsonLd(shown.slice(0, 30), lang, heading),
    ],
    noscriptHtml: shell(inner),
  };
}
