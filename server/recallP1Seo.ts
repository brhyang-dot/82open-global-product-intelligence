/**
 * Server rendering for the two P1 pages: the recall statistics hub (`/stats`) and
 * the product check (`/check`).
 *
 * Both pages are answered with the SPA shell plus route-specific head tags and a
 * readable body inside `#root`, so a crawler — or a reader without JavaScript —
 * gets the numbers and the links, not an empty container. The statistics body is
 * generated from the same `RecallStats` object the API returns, so the rendered
 * page and the hydrated page cannot disagree.
 */
import type { UILanguage } from '../src/types';
import { LICENCE_URL, SITE_NAME } from '../src/data/siteConfig';
import { p1Copy, ENGLISH_ONLY_NOTE } from '../src/data/portalP1Copy';
import { labelIn, type Label } from '../src/data/recallLabels';
import { LANGUAGE_META, langPrefix } from '../src/i18n/languages';
import {
  escapeHtml,
  indexableAlternatesForSuffix,
  isIndexableLanguage,
  type PageMeta,
} from './seo';
import type { RecallCheckResult, RecallCheckHit } from './recallCheck';
import type { RecallStats, StatRow, TrendRow } from './recallStats';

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

function shell(inner: string): string {
  return `<div style="max-width:880px;margin:0 auto;padding:32px 20px;font-family:${FONT};line-height:1.65;color:${INK}">${inner}</div>`;
}

function sectionTitle(text: string): string {
  return `<h2 style="font-size:17px;margin:26px 0 8px">${escapeHtml(text)}</h2>`;
}

function note(text: string): string {
  return `<p style="font-size:12px;color:${MUTED};margin:4px 0 10px">${escapeHtml(text)}</p>`;
}

/** One label / bar / count row, built from plain elements so no CSS is needed. */
function barRow(label: string, count: number, max: number, href?: string): string {
  const pct = max > 0 ? Math.max(2, Math.round((count / max) * 100)) : 0;
  const name = href
    ? `<a href="${escapeHtml(href)}" style="color:${ACCENT};text-decoration:none">${escapeHtml(label)}</a>`
    : escapeHtml(label);
  return `<tr>
      <td style="padding:3px 10px 3px 0;font-size:13px;vertical-align:middle;max-width:220px">${name}</td>
      <td style="padding:3px 8px;width:100%;vertical-align:middle"><div style="background:${LINE};border-radius:4px;height:8px"><div style="width:${pct}%;background:${ACCENT};height:8px;border-radius:4px"></div></div></td>
      <td style="padding:3px 0;font-size:13px;font-variant-numeric:tabular-nums;text-align:right;white-space:nowrap">${count}</td>
    </tr>`;
}

function bars(rows: StatRow[], lang: UILanguage, origin: string): string {
  if (!rows.length) return '';
  const max = Math.max(...rows.map((row) => row.count));
  return `<table style="width:100%;border-collapse:collapse">${rows
    .map((row) =>
      barRow(
        labelIn(row.label, lang),
        row.count,
        max,
        row.href ? `${origin}${pathIn(lang, row.href)}` : undefined
      )
    )
    .join('')}</table>`;
}

function trendTable(rows: TrendRow[], kind: 'month' | 'day'): string {
  if (!rows.length) return '';
  const max = Math.max(...rows.map((row) => row.count), 1);
  const label = (key: string) => (kind === 'month' ? key : key.slice(5));
  return `<table style="width:100%;border-collapse:collapse">${rows
    .map((row) => barRow(label(row.key), row.count, max))
    .join('')}</table>`;
}

function kpiCard(label: string, value: string, sub?: string): string {
  return `<div style="flex:1 1 150px;min-width:130px;border:1px solid ${LINE};border-radius:12px;padding:12px 14px;background:#fff">
      <div style="font-size:11px;color:${MUTED};text-transform:uppercase;letter-spacing:.04em">${escapeHtml(label)}</div>
      <div style="font-size:22px;font-weight:700;margin-top:2px;font-variant-numeric:tabular-nums">${escapeHtml(value)}</div>
      ${sub ? `<div style="font-size:11px;color:${MUTED};margin-top:2px">${escapeHtml(sub)}</div>` : ''}
    </div>`;
}

function datasetJsonLd(stats: RecallStats, lang: UILanguage, origin: string, canonical: string): Record<string, unknown> {
  const copy = p1Copy(lang);
  return {
    '@context': 'https://schema.org',
    '@type': 'Dataset',
    '@id': `${canonical}#dataset`,
    name: copy.statsTitle,
    description: copy.statsDescription,
    url: canonical,
    inLanguage: LANGUAGE_META[lang].htmlLang,
    isAccessibleForFree: true,
    license: LICENCE_URL,
    creator: { '@type': 'Organization', '@id': `${origin}/#organization`, name: SITE_NAME, url: origin },
    temporalCoverage: stats.publishedFrom && stats.publishedTo ? `${stats.publishedFrom}/${stats.publishedTo}` : undefined,
    dateModified: stats.generatedAt,
    variableMeasured: [
      'Number of recall notices by publishing authority',
      'Number of notices by product group',
      'Number of notices by hazard type',
      'Number of notices by notifying country',
      'Number of notices by country of origin',
      'Number of notices by brand',
      'Number of notices by publication month',
    ],
    size: `${stats.total} notices`,
  };
}

function breadcrumbJsonLd(canonical: string, name: string, origin: string, lang: UILanguage): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '82OPEN', item: `${origin}${pathIn(lang, '')}` },
      { '@type': 'ListItem', position: 2, name: p1Copy(lang).statsGoRecall, item: `${origin}${pathIn(lang, '/recall')}` },
      { '@type': 'ListItem', position: 3, name, item: canonical },
    ],
  };
}

/**
 * `/stats` and `/:lang/stats`.
 *
 * Indexable in Korean and English, the two languages the site writes; the other
 * four prefixes render the English page with a line saying so and stay
 * `noindex, follow`, exactly like an untranslated alert page.
 */
export function statsPageMeta(stats: RecallStats, lang: UILanguage, origin: string): PageMeta {
  const copy = p1Copy(lang);
  const suffix = '/stats';
  const canonical = `${origin}${pathIn(lang, suffix)}`;
  const englishOnly = ENGLISH_ONLY_NOTE[lang];
  const asOf = new Date(stats.generatedAt);
  const asOfText = `${asOf.toISOString().slice(0, 10)} ${asOf.toISOString().slice(11, 16)} UTC`;

  const sourcesTable = stats.sources.length
    ? `<table style="width:100%;border-collapse:collapse">${stats.sources
        .map((row) =>
          barRow(
            labelIn(row.label, lang),
            row.count,
            Math.max(...stats.sources.map((item) => item.count), 1),
            `${origin}${pathIn(lang, `/recall?source=${row.key}`)}`
          )
        )
        .join('')}</table>`
    : '';

  const method = `<h2 style="font-size:17px;margin:26px 0 8px">${escapeHtml(copy.statsMethodTitle)}</h2><ul style="font-size:13px;color:${MUTED};padding-left:20px">${copy.statsMethod
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join('')}</ul>
       <h2 style="font-size:17px;margin:26px 0 8px">${escapeHtml(copy.statsLimitsTitle)}</h2><ul style="font-size:13px;color:${MUTED};padding-left:20px">${copy.statsLimits
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join('')}</ul>`;

  const inner = `
    <p style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:${MUTED};margin:0 0 6px">${escapeHtml(
      SITE_NAME
    )} · ${escapeHtml(copy.statsEyebrow)}</p>
    <h1 style="font-size:26px;margin:0 0 8px">${escapeHtml(copy.statsTitle)}</h1>
    <p style="font-size:14px;color:${MUTED};margin:0 0 14px">${escapeHtml(copy.statsIntro)}</p>
    ${
      englishOnly
        ? `<p style="font-size:12px;color:#92400e;margin:0 0 12px">${escapeHtml(englishOnly)}</p>`
        : ''
    }
    <div style="display:flex;gap:10px;flex-wrap:wrap;margin:0 0 6px">
      ${kpiCard(copy.statsTotal, String(stats.total))}
      ${kpiCard(copy.statsLatest, stats.publishedTo || '—')}
      ${kpiCard(copy.statsRange, stats.publishedFrom && stats.publishedTo ? `${stats.publishedFrom} ~ ${stats.publishedTo}` : '—')}
      ${kpiCard(copy.statsModels, String(stats.identifiers.models))}
      ${kpiCard(copy.statsBarcodes, String(stats.identifiers.barcodes))}
      ${kpiCard(copy.statsMatched, String(stats.matchedDossiers))}
    </div>
    <p style="font-size:12px;color:${MUTED};margin:2px 0 0">${escapeHtml(copy.statsAsOf)} ${escapeHtml(asOfText)}</p>
    ${
      stats.total === 0
        ? `<p style="margin-top:18px">${escapeHtml(copy.statsEmpty)}</p>`
        : `
    ${sectionTitle(copy.statsSources)}
    ${note(copy.statsSourcesNote)}
    ${sourcesTable}
    ${sectionTitle(copy.statsHazards)}
    ${note(copy.statsHazardsNote)}
    ${bars(stats.hazards, lang, origin)}
    ${stats.hazardsUnstated ? note(copy.statsHazardsUnstated(stats.hazardsUnstated)) : ''}
    ${sectionTitle(copy.statsCategories)}
    ${note(copy.statsCategoriesNote)}
    ${bars(stats.categories, lang, origin)}
    ${
      stats.recallTypes.length
        ? `${sectionTitle(copy.statsRecallTypes)}${note(copy.statsRecallTypesNote)}${bars(stats.recallTypes, lang, origin)}`
        : ''
    }
    ${sectionTitle(copy.statsCountries)}
    ${note(copy.statsCountriesNote)}
    ${bars(stats.countries, lang, origin)}
    ${sectionTitle(copy.statsOrigins)}
    ${note(copy.statsOriginsNote)}
    ${bars(stats.origins, lang, origin)}
    ${stats.originsUnstated ? note(copy.statsOriginsUnstated(stats.originsUnstated)) : ''}
    ${sectionTitle(copy.statsBrands)}
    ${note(copy.statsBrandsNote(stats.brandCount))}
    ${bars(stats.brands, lang, origin)}
    ${sectionTitle(copy.statsMonths)}
    ${note(copy.statsMonthsNote)}
    ${trendTable(stats.months, 'month')}
    ${sectionTitle(copy.statsDays)}
    ${note(copy.statsDaysNote)}
    ${trendTable(stats.days, 'day')}
    `}
    ${method}
    <p style="margin-top:22px;font-size:13px">
      <a href="${escapeHtml(`${origin}${pathIn(lang, '/check')}`)}" style="color:${ACCENT}">${escapeHtml(copy.statsGoCheck)}</a>
      ·
      <a href="${escapeHtml(`${origin}${pathIn(lang, '/recall')}`)}" style="color:${ACCENT}">${escapeHtml(copy.statsGoRecall)}</a>
    </p>
    <p style="font-size:12px;color:${MUTED}">${escapeHtml(copy.statsShareLine(stats.total, stats.publishedFrom, stats.publishedTo))}</p>`;

  return {
    lang,
    title: clip(copy.statsPageTitle, 110),
    description: clip(copy.statsDescription, 300),
    canonical,
    alternates: indexableAlternatesForSuffix(origin, suffix),
    robots: isIndexableLanguage(lang) ? 'index, follow, max-image-preview:large' : 'noindex, follow',
    ogType: 'website',
    jsonLd: [
      datasetJsonLd(stats, lang, origin, canonical),
      {
        '@context': 'https://schema.org',
        '@type': 'WebPage',
        '@id': `${canonical}#webpage`,
        url: canonical,
        name: copy.statsPageTitle,
        description: copy.statsDescription,
        inLanguage: LANGUAGE_META[lang].htmlLang,
        isAccessibleForFree: true,
        mainEntity: { '@id': `${canonical}#dataset` },
        isPartOf: { '@id': `${origin}/#website` },
        dateModified: stats.generatedAt,
      },
      breadcrumbJsonLd(canonical, copy.statsTitle, origin, lang),
    ],
    noscriptHtml: shell(inner),
  };
}

function hitHtml(hit: RecallCheckHit, lang: UILanguage, origin: string): string {
  const copy = p1Copy(lang);
  const identifiers = [
    hit.brand ? `${copy.checkHitBrand}: ${hit.brand}` : '',
    hit.model ? `${copy.checkHitModel}: ${hit.model}` : '',
    hit.barcode ? `${copy.checkHitBarcode}: ${hit.barcode}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return `<li style="margin-bottom:12px">
      <a href="${escapeHtml(`${origin}${hit.path}`)}" style="color:${ACCENT};font-weight:600">${escapeHtml(hit.title)}</a>
      <div style="font-size:12px;color:${MUTED}">${escapeHtml(
        `${copy.checkHitPublished} ${hit.publishedAt} · ${copy.checkHitSource} ${hit.sourceLabel}${
          hit.riskTypes.length ? ` · ${hit.riskTypes.join(', ')}` : ''
        }`
      )}</div>
      ${identifiers ? `<div style="font-size:12px;font-family:ui-monospace,monospace">${escapeHtml(identifiers)}</div>` : ''}
      <div style="font-size:12px">${escapeHtml(copy.checkReason[hit.reason])} · <a href="${escapeHtml(
        hit.sourceUrl
      )}" rel="nofollow noopener" style="color:${ACCENT}">${escapeHtml(copy.checkHitOriginal)}</a></div>
    </li>`;
}

/** The result block, shared by the SSR body and (structurally) the browser view. */
function checkResultHtml(result: RecallCheckResult, lang: UILanguage, origin: string): string {
  const copy = p1Copy(lang);
  const checkedAt = result.checkedAt.replace('T', ' ').slice(0, 16);
  const heading =
    result.state === 'match' ? copy.checkStateMatch : result.state === 'similar' ? copy.checkStateSimilar : copy.checkStateNone;
  const tone = result.state === 'match' ? '#b91c1c' : result.state === 'similar' ? '#b45309' : '#334155';
  const body =
    result.state === 'match'
      ? copy.checkMatchBody(result.hits.length)
      : result.state === 'similar'
      ? copy.checkSimilarBody(result.hits.length)
      : copy.checkNoneBody(checkedAt, result.total, result.latest);

  return `<section style="border:1px solid ${LINE};border-radius:12px;padding:16px;background:#fff;margin-top:16px">
      <p style="font-size:12px;color:${MUTED};margin:0 0 4px">${escapeHtml(result.query)}</p>
      <h2 style="font-size:16px;margin:0 0 6px;color:${tone}">${escapeHtml(heading)}</h2>
      <p style="font-size:13px;margin:0 0 8px">${escapeHtml(body)}</p>
      ${
        result.hits.length
          ? `<ul style="padding-left:18px;margin:8px 0 0">${result.hits.map((hit) => hitHtml(hit, lang, origin)).join('')}</ul>`
          : `<p style="font-size:13px;margin:0 0 8px">${escapeHtml(copy.checkNoneNext)}</p>`
      }
      <p style="font-size:12px;color:${MUTED};margin:10px 0 0">${escapeHtml(
        copy.checkDatasetLine(result.total, result.latest)
      )} · ${escapeHtml(copy.checkCheckedAt)} ${escapeHtml(checkedAt)} UTC</p>
    </section>`;
}

function agencyHtml(
  agencies: Array<{ id: string; label: Label; count: number; url: string }>,
  lang: UILanguage
): string {
  const copy = p1Copy(lang);
  return `<ul style="font-size:13px;padding-left:18px;margin:6px 0 0">${agencies
    .map(
      (agency) =>
        `<li><a href="${escapeHtml(agency.url)}" rel="nofollow noopener" style="color:${ACCENT}">${escapeHtml(
          labelIn(agency.label, lang)
        )}</a> — ${escapeHtml(copy.checkAgencyLine(agency.count))}</li>`
    )
    .join('')}</ul>`;
}

/**
 * `/check` and `/:lang/check`.
 *
 * The page itself is indexable; a page carrying a result (`?q=`) is not — a
 * thousand query permutations are not a thousand pages, and the canonical always
 * points at the clean tool page.
 */
export function checkPageMeta(
  lang: UILanguage,
  origin: string,
  result: RecallCheckResult | null,
  agencies: Array<{ id: string; label: Label; count: number; url: string }>
): PageMeta {
  const copy = p1Copy(lang);
  const suffix = '/check';
  const canonical = `${origin}${pathIn(lang, suffix)}`;
  const formAction = `${origin}${pathIn(lang, suffix)}`;
  const englishOnly = ENGLISH_ONLY_NOTE[lang];

  const inner = `
    <p style="font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:${MUTED};margin:0 0 6px">${escapeHtml(
      SITE_NAME
    )} · ${escapeHtml(copy.checkEyebrow)}</p>
    <h1 style="font-size:26px;margin:0 0 8px">${escapeHtml(copy.checkTitle)}</h1>
    <p style="font-size:14px;color:${MUTED};margin:0 0 14px">${escapeHtml(copy.checkIntro)}</p>
    ${
      englishOnly
        ? `<p style="font-size:12px;color:#92400e;margin:0 0 12px">${escapeHtml(englishOnly)}</p>`
        : ''
    }
    <form action="${escapeHtml(formAction)}" method="get" style="display:flex;gap:8px;flex-wrap:wrap;margin:0 0 6px">
      <label for="q" style="position:absolute;left:-9999px">${escapeHtml(copy.checkLabel)}</label>
      <input id="q" name="q" value="${escapeHtml(result?.query || '')}" placeholder="${escapeHtml(
        copy.checkPlaceholder
      )}" style="flex:1 1 240px;min-width:0;padding:10px 12px;border:1px solid #cbd5e1;border-radius:10px;font-size:14px" />
      <button type="submit" style="padding:10px 18px;background:${ACCENT};color:#fff;border:0;border-radius:10px;font-size:13px;font-weight:600;cursor:pointer">${escapeHtml(
        copy.checkButton
      )}</button>
    </form>
    ${result ? checkResultHtml(result, lang, origin) : ''}
    <h2 style="font-size:17px;margin:26px 0 8px">${escapeHtml(copy.checkGuideTitle)}</h2>
    <ul style="font-size:13px;color:${MUTED};padding-left:20px">${copy.checkGuide
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join('')}</ul>
    <h2 style="font-size:17px;margin:26px 0 4px">${escapeHtml(copy.checkAgenciesTitle)}</h2>
    ${agencyHtml(agencies, lang)}
    <p style="font-size:12px;color:${MUTED};margin-top:16px">${escapeHtml(copy.checkDisclaimer)}</p>
    <p style="margin-top:18px;font-size:13px">
      <a href="${escapeHtml(`${origin}${pathIn(lang, '/stats')}`)}" style="color:${ACCENT}">${escapeHtml(copy.checkGoStats)}</a>
      ·
      <a href="${escapeHtml(`${origin}${pathIn(lang, '/recall')}`)}" style="color:${ACCENT}">${escapeHtml(copy.checkSearchInRecall)}</a>
    </p>`;

  return {
    lang,
    title: clip(copy.checkPageTitle, 110),
    description: clip(copy.checkDescription, 300),
    canonical,
    alternates: indexableAlternatesForSuffix(origin, suffix),
    robots: result ? 'noindex, follow' : isIndexableLanguage(lang) ? 'index, follow, max-image-preview:large' : 'noindex, follow',
    ogType: 'website',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        '@id': `${canonical}#app`,
        name: copy.checkTitle,
        description: copy.checkDescription,
        url: canonical,
        applicationCategory: 'UtilitiesApplication',
        operatingSystem: 'Any',
        inLanguage: LANGUAGE_META[lang].htmlLang,
        isAccessibleForFree: true,
        publisher: { '@type': 'Organization', '@id': `${origin}/#organization`, name: SITE_NAME, url: origin },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        inLanguage: LANGUAGE_META[lang].htmlLang,
        mainEntity: [
          {
            '@type': 'Question',
            name: copy.checkStateNone,
            acceptedAnswer: { '@type': 'Answer', text: copy.checkDisclaimer },
          },
          {
            '@type': 'Question',
            name: copy.checkGuideTitle,
            acceptedAnswer: { '@type': 'Answer', text: copy.checkGuide.join(' ') },
          },
        ],
      },
      breadcrumbJsonLd(canonical, copy.checkTitle, origin, lang),
    ],
    noscriptHtml: shell(inner),
  };
}

export type { Label };
