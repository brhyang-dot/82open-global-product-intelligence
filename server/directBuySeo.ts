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
 */
import type { UILanguage } from '../src/types';
import { LICENCE_SCOPE, LICENCE_URL, SITE_NAME } from '../src/data/siteConfig';
import { directBuyCopy } from '../src/data/directBuyCopy';
import { ENGLISH_ONLY_NOTE } from '../src/data/portalP1Copy';
import {
  directBuyAgencyLabel,
  directBuyCategoryLabel,
  directBuyPlatformLabel,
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
  directBuyFacets,
  directBuyHubLabel,
  directBuyHubMatches,
  directBuyIndexedHubs,
  filterDirectBuyRows,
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
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE};white-space:nowrap">${escapeHtml(rowPlatforms(row, lang))}</td>
      <td style="padding:6px 8px;border-bottom:1px solid ${LINE};max-width:300px;overflow-wrap:anywhere"><strong>${escapeHtml(row.item || '—')}</strong><br/><span style="color:${MUTED}">${escapeHtml(
        clip(row.productName || '', 64)
      )}</span></td>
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
        const href = `${baseUrl}?${param}=${encodeURIComponent(item.key)}`;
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
  const allHref = `${baseUrl}`;
  return `<nav aria-label="${escapeHtml(isKo(lang) ? '빠른 필터' : 'Quick filters')}" style="margin:12px 0 6px">
    <div style="margin:0 0 4px"><a href="${escapeHtml(allHref)}" style="display:inline-block;padding:3px 10px;border-radius:999px;border:1px solid ${
      !filter.platform && !filter.substance && !filter.category ? ACCENT : '#cbd5e1'
    };color:${ACCENT};text-decoration:none;font-size:12px">${escapeHtml(copy.chipAll)}</a></div>
    ${group(copy.chipPlatform, 'platform', facets.platforms, (key) => directBuyPlatformLabel(key, lang))}
    ${group(copy.chipSubstance, 'substance', facets.substances, (key) => directBuySubstanceLabel(key, lang))}
    ${group(copy.chipCategory, 'category', facets.categories, (key) => directBuyCategoryLabel(key, lang))}
  </nav>`;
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

function itemListJsonLd(rows: DirectBuyRow[], lang: UILanguage, name: string): Record<string, unknown> {
  const ko = isKo(lang);
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: rows.length,
    itemListElement: rows.map((row, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: clip(
        `${rowPlatforms(row, lang)} · ${row.item} ${row.productName} — ${rowSubstances(row, lang)} · ${
          ko ? row.measure.ko : row.measure.en
        }`,
        160
      ),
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

function pageUrl(baseUrl: string, filter: DirectBuyFilter, page: number): string {
  const params = new URLSearchParams();
  if (filter.platform) params.set('platform', filter.platform);
  if (filter.substance) params.set('substance', filter.substance);
  if (filter.category) params.set('category', filter.category);
  if (filter.q) params.set('q', filter.q);
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `${baseUrl}?${query}` : baseUrl;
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
  const filter = options.filter || {};
  const ko = isKo(lang);
  const englishOnly = ENGLISH_ONLY_NOTE[lang];

  const filtered = filterDirectBuyRows(rows, filter);
  const facets = options.facets || directBuyFacets(rows);
  const perPage = Math.min(Math.max(options.perPage || DIRECT_BUY_PAGE_SIZE, 1), 200);
  const pages = Math.max(1, Math.ceil(filtered.length / perPage));
  const page = Math.min(Math.max(options.page || 1, 1), pages);
  const pageRows = filtered.slice((page - 1) * perPage, page * perPage);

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
      englishOnly
        ? `<p style="font-size:12px;color:#92400e;margin:0 0 10px">${escapeHtml(englishOnly)}</p>`
        : ''
    }
    ${chipHtml(facets, filter, lang, origin, baseUrl)}
    <p style="font-size:12px;color:${MUTED};margin:6px 0 10px">${escapeHtml(
      copy.showingLine(pageRows.length, filtered.length)
    )} · ${escapeHtml(copy.totalLine(rows.length))}</p>
    ${
      pageRows.length
        ? tableHtml(pageRows, lang, origin, copy.tableCaption)
        : `<p>${escapeHtml(copy.empty)}</p>`
    }
    ${pagination}
    ${hubLinksHtml(rows, lang, origin)}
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
      datasetJsonLd(filtered, lang, origin, canonical, copy.indexTitle, description),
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
 */
export function directBuyHubMeta(
  kind: 'platform' | 'substance' | 'category',
  key: string,
  rows: DirectBuyRow[],
  lang: UILanguage,
  origin: string
): PageMeta {
  const copy = directBuyCopy(lang);
  const ko = isKo(lang);
  const suffix = `/direct-buy/${kind}/${key}`;
  const canonical = `${origin}${pathIn(lang, suffix)}`;
  const matched = directBuyHubMatches(rows, kind, key);
  const displayName = directBuyHubLabel(kind, key, lang);
  const heading =
    kind === 'platform'
      ? copy.platformHubTitle(displayName)
      : kind === 'substance'
      ? copy.substanceHubTitle(displayName)
      : copy.categoryHubTitle(displayName);
  const lead =
    kind === 'platform'
      ? copy.platformHubLead(displayName, matched.length)
      : kind === 'substance'
      ? copy.substanceHubLead(displayName, matched.length)
      : copy.categoryHubLead(displayName, matched.length);

  const shown = matched.slice(0, DIRECT_BUY_PAGE_SIZE);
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
    ${
      shown.length
        ? tableHtml(shown, lang, origin, copy.tableCaption)
        : `<p>${escapeHtml(copy.empty)}</p>`
    }
    ${matched.length > shown.length ? `<p style="font-size:12px;color:${MUTED}">${escapeHtml(copy.showingLine(shown.length, matched.length))}</p>` : ''}
    ${hubLinksHtml(rows, lang, origin, `${kind}:${key}`)}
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

  const indexable = matched.length >= DIRECT_BUY_HUB_MIN_RECORDS && isIndexableLanguage(lang);

  return {
    lang,
    title: pageTitle,
    description,
    canonical,
    alternates: indexableAlternatesForSuffix(origin, suffix),
    robots: indexable ? 'index, follow, max-image-preview:large' : 'noindex, follow',
    ogType: 'website',
    jsonLd: [
      datasetJsonLd(matched, lang, origin, canonical, heading, description),
      itemListJsonLd(shown.slice(0, 30), lang, heading),
    ],
    noscriptHtml: shell(inner),
  };
}
