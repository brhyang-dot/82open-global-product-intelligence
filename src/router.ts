/**
 * Real-path routing for 82SHOPS Open Product Intelligence.
 *
 * The app used to live entirely behind `?view=` / `?product=` query strings,
 * which meant every product shared one URL for search engines. Every view now
 * has a crawlable path, while the old query form keeps working so no shared or
 * indexed link breaks.
 *
 *   /                     Korean catalog (default language)
 *   /p/:id                Korean product dossier  (canonical)
 *   /ko/p/:id             Korean product dossier  (accepted alias)
 *   /en/p/:id             English product dossier (canonical for English)
 *   /en                   English catalog
 *   /submit /compare /methodology /knowledge
 *   /privacy /terms /rights /admin
 *   /01/:gtin             GS1 Digital Link entry, redirected to the dossier
 *   /?product=:id&lang=en  legacy form, still parsed
 */
import type { AppView, UILanguage } from './types';
import { SITE_ORIGIN } from './data/siteConfig';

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
  const langParam = params.get('lang');
  let lang: UILanguage = langParam === 'en' ? 'en' : 'ko';

  const segments = (pathname || '/')
    .split('/')
    .filter(Boolean)
    .map(safeDecode);

  let rest = segments;
  if (rest[0] === 'ko' || rest[0] === 'en') {
    lang = rest[0];
    rest = rest.slice(1);
  }
  // An explicit ?lang= wins over the path prefix (share links rely on this).
  if (langParam === 'en' || langParam === 'ko') lang = langParam;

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

function langPrefix(lang: UILanguage): string {
  return lang === 'en' ? '/en' : '';
}

export function productPath(id: string, lang: UILanguage = 'ko'): string {
  return `${langPrefix(lang)}/p/${encodeURIComponent(id)}`;
}

export function viewPath(view: AppView, lang: UILanguage = 'ko'): string {
  if (view === 'catalog') return langPrefix(lang) || '/';
  if (view === 'notfound') return langPrefix(lang) || '/';
  return `${langPrefix(lang)}/${view}`;
}

export function searchPath(q: string, lang: UILanguage = 'ko'): string {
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
export function productShareUrl(id: string, lang: UILanguage = 'ko'): string {
  return `${SITE_ORIGIN}/p/${encodeURIComponent(id)}?lang=${lang}`;
}

export function gs1Path(gtin: string): string {
  return `/01/${encodeURIComponent(gtin)}`;
}

/** Absolute canonical URL for a route, matching what the server renders. */
export function canonicalUrl(state: RouteState): string {
  if (state.productId) return `${SITE_ORIGIN}${productPath(state.productId, state.lang)}`;
  if (state.view === 'catalog') return `${SITE_ORIGIN}${langPrefix(state.lang) || '/'}`;
  return `${SITE_ORIGIN}${viewPath(state.view, state.lang)}`;
}
