/**
 * Real-path routing for 82SHOPS Open Product Intelligence.
 *
 * The app used to live entirely behind `?view=` / `?product=` query strings,
 * which meant every product shared one URL for search engines. Every view now
 * has a crawlable path, and each of the six interface languages has its own
 * prefix so a translation is a real address rather than a cookie:
 *
 *   /                     Korean catalog (default)
 *   /p/:id                Korean product dossier
 *   /ko/p/:id             Korean alias
 *   /en  /ja  /zh  /es  /de                     catalog in that language
 *   /en/p/:id  /ja/p/:id  /zh/p/:id  ...        product dossier in that language
 *   /:lang/submit|compare|methodology|...       static views per language
 *   /01/:gtin             GS1 Digital Link entry, redirected to the dossier
 *   /?product=:id&lang=en legacy form, still parsed
 */
import type { AppView, UILanguage } from './types';
import { SITE_ORIGIN } from './data/siteConfig';
import { DEFAULT_LANGUAGE, LANGUAGE_META, langPrefix, UI_LANGUAGES } from './i18n/languages';

export interface RouteState {
  lang: UILanguage;
  view: AppView;
  productId: string | null;
  q: string;
}

const VIEW_SEGMENTS: Record<string, AppView> = {
  submit: 'submit',
  compare: 'compare',
  methodology: 'methodology',
  knowledge: 'knowledge',
  privacy: 'privacy',
  terms: 'terms',
  rights: 'rights',
  admin: 'admin',
};

export const CATALOG_PATH_SEGMENTS = Object.keys(VIEW_SEGMENTS);

const PREFIXED_LANGUAGES = UI_LANGUAGES.filter((lang) => lang !== DEFAULT_LANGUAGE) as UILanguage[];
const ACCEPTED_PREFIXES = [...PREFIXED_LANGUAGES, DEFAULT_LANGUAGE] as string[];

export function normalizeLanguage(value: string | null | undefined): UILanguage | null {
  if (!value) return null;
  const lower = value.toLowerCase().split('-')[0];
  return (UI_LANGUAGES as string[]).includes(lower) ? (lower as UILanguage) : null;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Parse a location into the app's route state. Pure: pass pathname + search. */
export function parseRoute(pathname: string, search: string): RouteState {
  const params = new URLSearchParams(search || '');
  const langParam = normalizeLanguage(params.get('lang'));
  let lang: UILanguage = langParam || DEFAULT_LANGUAGE;

  const segments = (pathname || '/')
    .split('/')
    .filter(Boolean)
    .map(safeDecode);

  let rest = segments;
  if (rest[0] && ACCEPTED_PREFIXES.includes(rest[0])) {
    lang = rest[0] as UILanguage;
    rest = rest.slice(1);
  }
  // An explicit ?lang= wins over the path prefix (old share links rely on this).
  if (langParam) lang = langParam;

  const q = params.get('q') || '';

  // Legacy query routing (kept so old links and QR codes keep resolving).
  const legacyProduct = params.get('product');
  const legacyView = params.get('view');
  if (rest.length === 0) {
    if (legacyProduct) {
      return { lang, view: 'catalog', productId: safeDecode(legacyProduct), q };
    }
    if (legacyView && VIEW_SEGMENTS[legacyView]) {
      return { lang, view: VIEW_SEGMENTS[legacyView], productId: null, q };
    }
  }

  if (rest.length === 0) {
    return { lang, view: 'catalog', productId: null, q };
  }

  if (rest[0] === 'p' && rest[1]) {
    return { lang, view: 'catalog', productId: rest[1], q };
  }

  // /01/{gtin}: the server answers with a 301 to the dossier. If JavaScript
  // routing ever sees it first, fall back to a catalog search on that barcode.
  if (rest[0] === '01' && rest[1]) {
    return { lang, view: 'catalog', productId: null, q: rest[1] };
  }

  if (rest.length === 1 && VIEW_SEGMENTS[rest[0]]) {
    return { lang, view: VIEW_SEGMENTS[rest[0]], productId: null, q };
  }

  return { lang, view: 'notfound', productId: null, q };
}

/** `/p/:id`, `/en/p/:id`, `/ja/p/:id`, ... */
export function productPath(id: string, lang: UILanguage = DEFAULT_LANGUAGE): string {
  return `${langPrefix(lang)}/p/${encodeURIComponent(id)}`;
}

export function viewPath(view: AppView, lang: UILanguage = DEFAULT_LANGUAGE): string {
  const prefix = langPrefix(lang);
  if (view === 'catalog' || view === 'notfound') return prefix || '/';
  return `${prefix}/${view}`;
}

export function searchPath(q: string, lang: UILanguage = DEFAULT_LANGUAGE): string {
  const base = langPrefix(lang) || '/';
  const trimmed = q.trim();
  return trimmed ? `${base}?q=${encodeURIComponent(trimmed)}` : base;
}

/** Full path for a route state, used for history.pushState and anchor hrefs. */
export function routePath(state: RouteState): string {
  if (state.productId) return productPath(state.productId, state.lang);
  if (state.view === 'catalog') return searchPath(state.q, state.lang);
  return viewPath(state.view, state.lang);
}

/** Canonical, shareable product URL on the public domain (never the run.app host). */
export function productShareUrl(id: string, lang: UILanguage = DEFAULT_LANGUAGE): string {
  return `${SITE_ORIGIN}${productPath(id, lang)}`;
}

export function gs1Path(gtin: string): string {
  return `/01/${encodeURIComponent(gtin)}`;
}

/** Absolute canonical URL for a route, matching what the server renders. */
export function canonicalUrl(state: RouteState): string {
  return `${SITE_ORIGIN}${routePath(state)}`;
}

export { LANGUAGE_META };
