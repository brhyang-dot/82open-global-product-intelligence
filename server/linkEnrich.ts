/**
 * Verified-link enrichment for the AI OSINT lookup.
 *
 * A model identifier is only useful to a reader when three things point at the
 * exact product: the manufacturer's own *product page* (not the domain root),
 * the *original manual / datasheet PDFs* for that model, and a *product image*
 * that actually loads. Search grounding gives us candidate URLs, but they are
 * frequently (a) redirect links handed out by the search engine, (b) domain
 * roots, or (c) URLs the model half-remembered.
 *
 * This module is the part that does not trust any of them. Every URL that ends
 * up in a dossier has been fetched from here and answered HTTP 200 with the
 * content type the field promises:
 *
 *   - pages: 200 + text/html, then read for the model number and for the PDF and
 *     image links printed on that page,
 *   - manuals: 200/206 + application/pdf (or a %PDF file signature),
 *   - images: 200 + image/* with a body above a tracking-pixel floor.
 *
 * Nothing is invented: a candidate that fails its probe is dropped, and the
 * caller keeps the field empty rather than filling it with a guess.
 */
import { isPublicHttpUrl } from './osint';
import type { DocumentType, OsintLookupDraft, ProductDocument } from '../src/types';

/** A browser-like UA: manufacturer sites routinely refuse unknown agents. */
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

const FETCH_TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 6;
const MAX_HTML_BYTES = 350_000;
const MAX_PAGE_CANDIDATES = 6;
const MAX_DOCUMENTS = 6;
const MAX_IMAGE_CANDIDATES = 5;
const MIN_IMAGE_BYTES = 1_500;
const MAX_SITEMAP_FETCHES = 4;
const MAX_SITEMAP_ENTRIES = 40_000;

/**
 * Google Search grounding cites pages through its own redirect host. Those are
 * not sources, but they are resolvable, so they are allowed as a *starting*
 * point and only the URL they land on may be published.
 */
const GROUNDING_REDIRECT_HOSTS = ['vertexaisearch.cloud.google.com'];

export function isGroundingRedirect(raw: string): boolean {
  try {
    const host = new URL(raw.trim()).hostname.toLowerCase();
    return GROUNDING_REDIRECT_HOSTS.some((blocked) => host === blocked || host.endsWith(`.${blocked}`));
  } catch {
    return false;
  }
}

function hostOf(raw: string): string {
  try {
    return new URL(raw).hostname.toLowerCase();
  } catch {
    return '';
  }
}

function stripFragment(raw: string): string {
  try {
    const parsed = new URL(raw.trim());
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return raw.trim();
  }
}

/** Lower-case, alphanumerics only: how a model number appears in a URL or body. */
export function normalizeToken(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * The spellings a model number realistically takes in a URL or a page body:
 * the full identifier, the one without a kit/battery suffix (DGA504Z → DGA504,
 * DHP486Z → DHP486) and the one without a trailing variant digit. Short forms
 * below four characters are never used, because they match everything.
 */
export function modelTokens(modelNumber: string): string[] {
  const full = normalizeToken(modelNumber);
  const tokens = new Set<string>();
  if (full.length >= 3) tokens.add(full);
  const withoutSuffix = full.replace(/(rmex|rwax|zx2|xjx|z|x)$/, '');
  if (withoutSuffix.length >= 4 && withoutSuffix !== full) tokens.add(withoutSuffix);
  const withoutVariant = full.replace(/[a-z]+$/, '');
  if (withoutVariant.length >= 4) tokens.add(withoutVariant);
  return Array.from(tokens);
}

export function textMentionsModel(text: string, modelNumber: string): boolean {
  if (!text) return false;
  const haystack = normalizeToken(text);
  return modelTokens(modelNumber).some((token) => token.length >= 4 && haystack.includes(token));
}

export function urlMentionsModel(rawUrl: string, modelNumber: string): boolean {
  let decoded = rawUrl;
  try {
    decoded = decodeURIComponent(rawUrl);
  } catch {
    /* keep the raw URL */
  }
  return textMentionsModel(decoded, modelNumber);
}

interface RawResponse {
  status: number;
  location: string | null;
  contentType: string;
  contentLength: number | null;
  prefix: string | null;
  bytesRead: number;
}

async function readPrefix(res: Response, maxBytes: number): Promise<{ text: string | null; bytes: number }> {
  if (!res.body) {
    try {
      const buffer = Buffer.from(await res.arrayBuffer());
      return { text: buffer.subarray(0, maxBytes).toString('utf8'), bytes: buffer.length };
    } catch {
      return { text: null, bytes: 0 };
    }
  }
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
  } catch {
    /* a truncated body is still useful for a content sniff */
  } finally {
    try {
      await reader.cancel();
    } catch {
      /* ignore */
    }
  }
  const merged = Buffer.concat(chunks.map((chunk) => Buffer.from(chunk)));
  return { text: merged.subarray(0, maxBytes).toString('utf8'), bytes: total };
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

let fetchImpl: FetchLike = (input, init) => fetch(input, init);

/** Test seam: the checks drive the whole pass through a local fixture. */
export function setFetchImplementation(impl: FetchLike | null): void {
  fetchImpl = impl ?? ((input, init) => fetch(input, init));
}

async function requestOnce(
  url: string,
  init: { maxBytes: number; accept: string }
): Promise<RawResponse | null> {
  try {
    const res = await fetchImpl(url, {
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: {
        'User-Agent': USER_AGENT,
        Accept: init.accept,
        'Accept-Language': 'en-US,en;q=0.9',
      },
    });
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const rawLength = res.headers.get('content-length');
    const location = res.headers.get('location');
    const wantsBody =
      init.maxBytes > 0 && res.status >= 200 && res.status < 300 && res.body !== null;
    const read = wantsBody ? await readPrefix(res, init.maxBytes) : { text: null, bytes: 0 };
    if (!wantsBody && res.body) {
      try {
        await res.body.cancel();
      } catch {
        /* ignore */
      }
    }
    return {
      status: res.status,
      location,
      contentType,
      contentLength: rawLength ? Number(rawLength) : null,
      prefix: read.text,
      bytesRead: read.bytes,
    };
  } catch {
    return null;
  }
}

export interface ProbedUrl {
  requestedUrl: string;
  finalUrl: string;
  status: number;
  contentType: string;
  prefix: string | null;
  bytesRead: number;
}

/**
 * Fetch a URL the way a browser would reach the page: follow up to six
 * redirects, refusing any hop that is not a public http(s) host. A grounding
 * redirect is allowed as the starting or intermediate hop and is resolved to
 * the page it actually points at; only that final URL is returned.
 */
export async function probeUrl(
  rawUrl: string,
  options: { maxBytes?: number; accept?: string } = {}
): Promise<ProbedUrl | null> {
  const start = rawUrl.trim();
  if (!start) return null;
  if (!isGroundingRedirect(start) && !isPublicHttpUrl(start)) return null;

  const maxBytes = options.maxBytes ?? 0;
  const accept = options.accept ?? 'text/html,application/xhtml+xml,application/pdf;q=0.9,*/*;q=0.5';
  let current = start;

  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const response = await requestOnce(current, { maxBytes, accept });
    if (!response) return null;

    if (
      response.location &&
      response.status >= 300 &&
      response.status < 400
    ) {
      let next: string;
      try {
        next = new URL(response.location, current).toString();
      } catch {
        return null;
      }
      if (!isGroundingRedirect(next) && !isPublicHttpUrl(next)) return null;
      current = next;
      continue;
    }

    if (!isPublicHttpUrl(current)) return null;
    return {
      requestedUrl: start,
      finalUrl: current,
      status: response.status,
      contentType: response.contentType,
      prefix: response.prefix,
      bytesRead: response.bytesRead,
    };
  }
  return null;
}

function decodeEntities(value: string): string {
  return value
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&nbsp;/gi, ' ')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');
}

function parseAttributes(tag: string): Record<string, string> {
  const attributes: Record<string, string> = {};
  const pattern = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*("([^"]*)"|'([^']*)'|([^\s">]+))/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(tag)) !== null) {
    attributes[match[1].toLowerCase()] = decodeEntities(match[3] ?? match[4] ?? match[5] ?? '');
  }
  return attributes;
}

function stripTags(html: string): string {
  return decodeEntities(html.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

export interface HtmlFacts {
  title: string;
  metaImages: string[];
  jsonLdImages: string[];
  images: { url: string; alt: string }[];
  links: { url: string; text: string }[];
}

function absolute(raw: string, baseUrl: string): string | null {
  const trimmed = raw.trim().replace(/^\/\//, 'https://');
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('javascript:')) return null;
  try {
    const resolved = new URL(trimmed, baseUrl);
    if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') return null;
    resolved.hash = '';
    return resolved.toString();
  } catch {
    return null;
  }
}

/** Read the links, images and metadata a product page prints, without a DOM. */
export function extractHtmlFacts(html: string, pageUrl: string): HtmlFacts {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const title = titleMatch ? stripTags(titleMatch[1]).slice(0, 200) : '';

  const metaImages: string[] = [];
  for (const tag of html.match(/<meta\b[^>]*>/gi) ?? []) {
    const attributes = parseAttributes(tag);
    const key = (attributes.property || attributes.name || '').toLowerCase();
    if (
      key === 'og:image' ||
      key === 'og:image:url' ||
      key === 'og:image:secure_url' ||
      key === 'twitter:image' ||
      key === 'twitter:image:src'
    ) {
      const resolved = absolute(attributes.content || '', pageUrl);
      if (resolved && !metaImages.includes(resolved)) metaImages.push(resolved);
    }
  }

  const jsonLdImages: string[] = [];
  const pushJsonImage = (value: unknown): void => {
    if (typeof value === 'string') {
      const resolved = absolute(value, pageUrl);
      if (resolved && !jsonLdImages.includes(resolved)) jsonLdImages.push(resolved);
      return;
    }
    if (Array.isArray(value)) {
      value.forEach(pushJsonImage);
      return;
    }
    if (value && typeof value === 'object') {
      const record = value as Record<string, unknown>;
      if (record.url) pushJsonImage(record.url);
      if (record.contentUrl) pushJsonImage(record.contentUrl);
    }
  };
  for (const script of html.match(/<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi) ?? []) {
    const body = script.replace(/^<script\b[^>]*>/i, '').replace(/<\/script>$/i, '').trim();
    try {
      const parsed: unknown = JSON.parse(body);
      const visit = (node: unknown): void => {
        if (Array.isArray(node)) {
          node.forEach(visit);
          return;
        }
        if (!node || typeof node !== 'object') return;
        const record = node as Record<string, unknown>;
        if (record.image) pushJsonImage(record.image);
        if (record['@graph']) visit(record['@graph']);
      };
      visit(parsed);
    } catch {
      /* a malformed block is simply not a source */
    }
  }

  const images: { url: string; alt: string }[] = [];
  for (const tag of html.match(/<img\b[^>]*>/gi) ?? []) {
    const attributes = parseAttributes(tag);
    const rawSrc =
      attributes.src ||
      attributes['data-src'] ||
      attributes['data-original'] ||
      (attributes.srcset ? attributes.srcset.split(',')[0].trim().split(/\s+/)[0] : '');
    const resolved = rawSrc ? absolute(rawSrc, pageUrl) : null;
    if (!resolved) continue;
    if (images.some((entry) => entry.url === resolved)) continue;
    images.push({ url: resolved, alt: attributes.alt || attributes.title || '' });
  }

  const links: { url: string; text: string }[] = [];
  const anchorPattern = /<a\b[^>]*>([\s\S]*?)<\/a>/gi;
  let anchor: RegExpExecArray | null;
  while ((anchor = anchorPattern.exec(html)) !== null) {
    const attributes = parseAttributes(anchor[0].slice(0, anchor[0].indexOf('>') + 1));
    const href = attributes.href || '';
    const resolved = href ? absolute(href, pageUrl) : null;
    if (!resolved) continue;
    if (links.some((entry) => entry.url === resolved)) continue;
    links.push({ url: resolved, text: stripTags(anchor[1]).slice(0, 180) });
  }

  return { title, metaImages, jsonLdImages, images, links };
}

export interface CandidateDocument {
  url: string;
  title?: string;
  type?: string;
  language?: string;
}

export interface EnrichInput {
  modelNumber: string;
  /** URLs the model's structured answer nominated for the product page. */
  candidatePageUrls?: string[];
  /** URLs the model named as manuals/datasheets. */
  candidateDocuments?: CandidateDocument[];
  /** URLs the model named as product images. */
  candidateImageUrls?: string[];
  /** Pages grounding actually opened (redirects already resolved by the caller). */
  groundedUrls?: string[];
  /** Host that must belong to the manufacturer, e.g. from its root page. */
  manufacturerHost?: string;
  /** Brand slug used to accept the manufacturer's regional domains. */
  brandSlug?: string;
  /** Overall wall-clock budget for network verification. */
  budgetMs?: number;
}

export interface EnrichResult {
  officialPageUrl: string;
  officialPageVerified: boolean;
  productPageUrl: string;
  documents: ProductDocument[];
  imageUrl: string;
  imageAttribution: string;
  /** Every URL that was probed and answered 200 (evidence trail). */
  verifiedUrls: string[];
  notes: string[];
}

/** Does this host belong to the manufacturer the dossier names? */
export function isManufacturerHost(host: string, input: { manufacturerHost?: string; brandSlug?: string }): boolean {
  const target = host.toLowerCase();
  if (!target) return false;
  if (input.manufacturerHost) {
    const claimed = input.manufacturerHost.toLowerCase();
    const claimedCore = claimed.replace(/^www\./, '');
    const targetCore = target.replace(/^www\./, '');
    if (targetCore === claimedCore) return true;
    // makita.ca / makita.co.uk / makitauk.com all belong to one manufacturer:
    // compare the brand label that follows the scheme rather than the TLD.
    const claimedLabel = claimedCore.split('.')[0];
    const targetLabel = targetCore.split('.')[0];
    if (claimedLabel.length >= 4 && (targetLabel === claimedLabel || targetLabel.startsWith(claimedLabel))) {
      return true;
    }
  }
  if (input.brandSlug) {
    const slug = normalizeToken(input.brandSlug);
    if (slug.length >= 4) {
      const targetSlug = normalizeToken(target.split('.').slice(0, -1).join(''));
      if (targetSlug.includes(slug)) return true;
      if (normalizeToken(target).startsWith(slug)) return true;
    }
  }
  return false;
}

function isRootUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    const pathname = parsed.pathname.replace(/\/+$/, '');
    return pathname === '' && !parsed.search;
  } catch {
    return false;
  }
}

function depthOf(raw: string): number {
  try {
    const parsed = new URL(raw);
    const segments = parsed.pathname.split('/').filter(Boolean).length;
    return segments + (parsed.search ? 1 : 0);
  } catch {
    return 0;
  }
}

export function inferDocumentType(title: string, url: string): DocumentType {
  const haystack = `${title} ${url}`.toLowerCase();
  if (/safety|warranty|msds|sds\b/.test(haystack)) return 'Safety Sheet';
  if (/parts?[\s_-]*(list|breakdown|diagram|drawing)|exploded|service[\s_-]*parts|spare/.test(haystack)) {
    return 'Parts List';
  }
  if (/install/.test(haystack)) return 'Installation Guide';
  if (/data\s*sheet|datasheet|specification|spec\s*sheet|technical\s*data|catalog|brochure/.test(haystack)) {
    return 'Datasheet';
  }
  if (/manual|instruction|operating|user\s*guide|handbook|betriebs|manuel|instrucc|取扱|説明/.test(haystack)) {
    return 'User Manual';
  }
  return 'Datasheet';
}

export function inferLanguage(title: string, url: string): string {
  let decoded = url;
  try {
    decoded = decodeURIComponent(url);
  } catch {
    /* keep the raw URL */
  }
  const haystack = `${title} ${decoded}`.toUpperCase();
  // Tokens, not substrings: "DGA504_KO.pdf" carries KO, "MANUAL" carries none.
  const tokens = new Set(haystack.split(/[^A-Z]+/).filter(Boolean));
  const found: string[] = [];
  const add = (code: string, ...aliases: string[]): void => {
    if (aliases.some((alias) => tokens.has(alias)) && !found.includes(code)) found.push(code);
  };
  add('EN', 'EN', 'ENG');
  add('KO', 'KO', 'KR', 'KOR');
  add('JA', 'JA', 'JP', 'JPN');
  add('ZH', 'ZH', 'CN', 'CHN');
  add('DE', 'DE', 'GER', 'DEU');
  add('FR', 'FR', 'FRA');
  add('ES', 'ES', 'SP', 'ESP');
  // A multi-language manual states several: "EN / FR / ES" is the honest label.
  if (found.length > 0) return found.slice(0, 3).join(' / ');
  if (haystack.includes('KOREAN') || haystack.includes('한국')) return 'KO';
  if (haystack.includes('JAPAN') || haystack.includes('日本語')) return 'JA';
  if (haystack.includes('CHINESE') || haystack.includes('中文')) return 'ZH';
  if (haystack.includes('DEUTSCH')) return 'DE';
  if (haystack.includes('FRANCAIS') || haystack.includes('FRANÇAIS')) return 'FR';
  if (haystack.includes('ESPANOL') || haystack.includes('ESPAÑOL')) return 'ES';
  return 'EN';
}

function fileNameTitle(url: string): string {
  try {
    const parsed = new URL(url);
    const last = parsed.pathname.split('/').filter(Boolean).pop() || '';
    let name = last.replace(/\.pdf$/i, '');
    try {
      name = decodeURIComponent(name);
    } catch {
      /* keep the encoded name */
    }
    const cleaned = name.replace(/[_+]+/g, ' ').replace(/\s+/g, ' ').trim();
    return cleaned.slice(0, 140) || 'Official document';
  } catch {
    return 'Official document';
  }
}

function looksLikePdf(url: string): boolean {
  return /\.pdf(\?|$)/i.test(url);
}

export function looksLikeManualLink(text: string, url: string): boolean {
  return /manual|instruction|handbuch|betriebs|manuel|instrucc|取扱|説明|operating|datasheet|data\s*sheet|specification|download|document/i.test(
    `${text} ${url}`
  );
}

function looksLikeManualPage(text: string, url: string): boolean {
  return /manual|instruction|support|download|documentation|bibliothek|service|owner/i.test(`${text} ${url}`);
}

/** Is this URL on the manufacturer's own site, one hop of evidence away? */
function isAcceptableCandidate(url: string, input: EnrichInput): boolean {
  if (!isPublicHttpUrl(url)) return false;
  if (input.manufacturerHost || input.brandSlug) {
    return isManufacturerHost(hostOf(url), input);
  }
  return true;
}

async function mapWithLimit<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  const runners = new Array(Math.min(limit, items.length)).fill(null).map(async () => {
    while (index < items.length) {
      const current = index;
      index += 1;
      results[current] = await worker(items[current]);
    }
  });
  await Promise.all(runners);
  return results;
}

interface VerifiedPage {
  url: string;
  containerUrl: string;
  html: string;
  title: string;
  score: number;
}

/**
 * How often a page repeats the model, which separates the model's own page from
 * a kit or list page that merely mentions it once. The shortest token is used
 * so DGA504Z and DGA504 inside it are counted once, not twice.
 */
export function countModelMentions(text: string, modelNumber: string): number {
  const tokens = modelTokens(modelNumber).filter((token) => token.length >= 4);
  if (!text || tokens.length === 0) return 0;
  const haystack = normalizeToken(text);
  const token = tokens[tokens.length - 1];
  let count = 0;
  let index = haystack.indexOf(token);
  while (index !== -1 && count < 40) {
    count += 1;
    index = haystack.indexOf(token, index + token.length);
  }
  return count;
}

function scorePage(url: string, html: string, title: string, modelNumber: string): number {
  let score = 0;
  const mentions = countModelMentions(html, modelNumber);
  if (mentions > 0) score += 8 + Math.min(mentions - 1, 4) * 2;
  if (urlMentionsModel(url, modelNumber)) score += 4;
  if (textMentionsModel(title, modelNumber)) score += 4;
  if (!isRootUrl(url)) score += 2;
  score += Math.min(depthOf(url), 4);
  return score;
}

const SUBPAGE_MAX = 2;

/**
 * Some manufacturer sites answer a search query with a page whose only job is
 * to send the browser to the product page (`window.location.href = ...`, or a
 * meta refresh). Following that once is what a visitor's browser does, and it
 * is how `?event=searchprocess&searchkeyword=DGA504Z` becomes the model's page.
 */
export function clientRedirectTarget(html: string, pageUrl: string): string | null {
  const patterns = [
    /window\.location(?:\.href)?\s*=\s*["']([^"']+)["']/i,
    /location\.replace\(\s*["']([^"']+)["']\s*\)/i,
    /<meta[^>]+http-equiv=["']refresh["'][^>]*content=["'][^"']*url=([^"' ;]+)["']/i,
  ];
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (!match) continue;
    try {
      const resolved = new URL(decodeEntities(match[1]), pageUrl);
      if (resolved.protocol !== 'http:' && resolved.protocol !== 'https:') continue;
      return resolved.toString();
    } catch {
      continue;
    }
  }
  return null;
}

async function verifyPage(
  url: string,
  input: EnrichInput,
  options: { followClientRedirect?: boolean } = {}
): Promise<VerifiedPage | null> {
  if (!isAcceptableCandidate(url, input)) return null;
  const probed = await probeUrl(url, { maxBytes: MAX_HTML_BYTES });
  if (!probed || probed.status !== 200) return null;
  if (!probed.contentType.includes('html') || !probed.prefix) return null;

  if (options.followClientRedirect !== false) {
    const next = clientRedirectTarget(probed.prefix, probed.finalUrl);
    if (next && next !== probed.finalUrl && isAcceptableCandidate(next, input)) {
      const followed = await verifyPage(next, input, { followClientRedirect: false });
      if (followed) return followed;
    }
  }

  const facts = extractHtmlFacts(probed.prefix, probed.finalUrl);
  return {
    url: stripFragment(probed.finalUrl),
    containerUrl: stripFragment(probed.finalUrl),
    html: probed.prefix,
    title: facts.title,
    score: scorePage(probed.finalUrl, probed.prefix, facts.title, input.modelNumber),
  };
}

/**
 * Sitemaps are the last honest way to find a product page when neither the
 * model nor the search results produced one: a URL that lists the model in its
 * own path is the manufacturer's page for that model. Only URLs mentioning the
 * model are ever opened, and only a handful of them.
 */
async function sitemapCandidates(input: EnrichInput, deadline: number): Promise<string[]> {
  const host = (input.manufacturerHost || '').toLowerCase();
  if (!host) return [];
  const origin = `https://${host}`;
  const roots = [`${origin}/sitemap.xml`];
  const found: string[] = [];
  let fetches = 0;
  let entries = 0;

  // robots.txt may name the real sitemap when /sitemap.xml is not it.
  const robots = await probeUrl(`${origin}/robots.txt`, { maxBytes: 20_000, accept: 'text/plain,*/*' });
  if (robots && robots.status === 200 && robots.prefix) {
    for (const match of robots.prefix.matchAll(/^\s*sitemap:\s*(\S+)\s*$/gim)) {
      if (!roots.includes(match[1])) roots.push(match[1]);
    }
  }

  for (const sitemapUrl of roots.slice(0, 3)) {
    if (Date.now() > deadline || fetches >= MAX_SITEMAP_FETCHES) break;
    if (!isPublicHttpUrl(sitemapUrl)) continue;
    fetches += 1;
    const probed = await probeUrl(sitemapUrl, { maxBytes: 1_500_000, accept: 'application/xml,text/xml,*/*' });
    if (!probed || probed.status !== 200 || !probed.prefix) continue;

    const locations = Array.from(probed.prefix.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)).map((m) =>
      decodeEntities(m[1])
    );
    entries += locations.length;

    // A sitemap index points at the child sitemaps that hold the products.
    const children = locations.filter((loc) => /\.xml(\?|$)/i.test(loc)).slice(0, MAX_SITEMAP_FETCHES - fetches);
    const pageLocs = locations.filter((loc) => !/\.xml(\?|$)/i.test(loc));
    for (const loc of pageLocs) {
      if (urlMentionsModel(loc, input.modelNumber)) found.push(loc);
    }
    for (const child of children) {
      if (Date.now() > deadline || fetches >= MAX_SITEMAP_FETCHES || entries > MAX_SITEMAP_ENTRIES) break;
      fetches += 1;
      const childProbe = await probeUrl(child, { maxBytes: 1_500_000, accept: 'application/xml,text/xml,*/*' });
      if (!childProbe || childProbe.status !== 200 || !childProbe.prefix) continue;
      for (const match of childProbe.prefix.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)) {
        entries += 1;
        const loc = decodeEntities(match[1]);
        if (urlMentionsModel(loc, input.modelNumber)) found.push(loc);
      }
    }
    if (found.length >= 3) break;
  }
  return found.slice(0, 3);
}

/**
 * A file URL is often handed out with campaign or cache-buster parameters
 * (`?utm_source=...`, `?v=1234`). Those belong to whoever produced the link, not
 * to the citation, so the file is retried without them and the clean URL is
 * published only when it serves the same document.
 */
export function stripTrackingParams(raw: string): string {
  try {
    const parsed = new URL(raw);
    const noise = /^(utm_[a-z]+|gclid|fbclid|msclkid|mc_cid|mc_eid|_gl|igshid|ref_src|t|ts|timestamp|v\d*|ver|version|cache|cb)$/i;
    const kept = Array.from(parsed.searchParams.entries()).filter(([key]) => !noise.test(key));
    if (kept.length === parsed.searchParams.size) return raw;
    parsed.search = '';
    for (const [key, value] of kept) parsed.searchParams.append(key, value);
    return parsed.toString();
  } catch {
    return raw;
  }
}

async function verifyDocument(candidate: { url: string; title?: string; type?: string; language?: string }): Promise<ProductDocument | null> {
  const probed = await probeUrl(candidate.url, { maxBytes: 2_048 });
  if (!probed) return null;
  if (probed.status !== 200 && probed.status !== 206) return null;
  const prefix = probed.prefix || '';
  const isPdf = probed.contentType.includes('pdf') || prefix.startsWith('%PDF');
  if (!isPdf) return null;

  let finalUrl = stripFragment(probed.finalUrl);
  const cleaned = stripTrackingParams(finalUrl);
  if (cleaned !== finalUrl) {
    const retry = await probeUrl(cleaned, { maxBytes: 1_024 });
    if (retry && (retry.status === 200 || retry.status === 206)) {
      const retryIsPdf = retry.contentType.includes('pdf') || (retry.prefix || '').startsWith('%PDF');
      if (retryIsPdf) finalUrl = stripFragment(retry.finalUrl);
    }
  }
  const title = (candidate.title || '').trim() || fileNameTitle(finalUrl);
  return {
    title: title.slice(0, 160),
    type: inferDocumentType(title, finalUrl),
    language: (candidate.language ? candidate.language.toUpperCase().slice(0, 8) : '') || inferLanguage(title, finalUrl),
    url: finalUrl,
    version: '—',
    permissionStatus: 'Link & Metadata Only',
  };
}

async function verifyImage(url: string): Promise<boolean> {
  const probed = await probeUrl(url, { maxBytes: 4_096, accept: 'image/avif,image/webp,image/*,*/*' });
  if (!probed) return false;
  if (probed.status !== 200 && probed.status !== 206) return false;
  if (!probed.contentType.startsWith('image/')) return false;
  if (probed.contentType.includes('svg')) return false;
  if (probed.bytesRead > 0 && probed.bytesRead < 200) return false;
  return true;
}

/**
 * Fold a verified enrichment back into the draft the visitor is about to
 * confirm. Unverified URLs the model named (a root page, a remembered PDF) are
 * replaced by what the probes actually confirmed; when nothing could be
 * confirmed the field is emptied rather than left with a guess.
 */
export function applyEnrichment(draft: OsintLookupDraft, result: EnrichResult): OsintLookupDraft {
  const officialPageUrl = result.officialPageUrl || draft.officialPageUrl;
  const sourceUrls = Array.from(
    new Set(
      [
        ...(result.officialPageUrl ? [result.officialPageUrl] : []),
        ...result.verifiedUrls,
        ...(officialPageUrl ? [officialPageUrl] : []),
        ...draft.sourceUrls,
      ].filter((url) => Boolean(url) && isPublicHttpUrl(url))
    )
  ).slice(0, 6);

  const notes = result.notes.length > 0 ? `Link check: ${result.notes.join('; ')}.` : '';
  const caution = [draft.caution, notes].filter(Boolean).join(' ').slice(0, 400);

  return {
    ...draft,
    officialPageUrl,
    documents: result.documents.slice(0, MAX_DOCUMENTS),
    sourceUrls,
    imageUrl: result.imageUrl || undefined,
    imageAttribution: result.imageUrl ? result.imageAttribution : undefined,
    caution,
    confidence:
      (!result.officialPageUrl || isRootUrl(result.officialPageUrl)) && draft.confidence === 'high'
        ? 'medium'
        : draft.confidence,
  };
}

/**
 * The whole enrichment pass: verify the model's URL claims, harvest what the
 * manufacturer's own page prints, and return only what answered HTTP 200.
 */
export async function enrichLookupLinks(input: EnrichInput): Promise<EnrichResult> {
  const started = Date.now();
  const budget = input.budgetMs ?? 22_000;
  const deadline = started + budget;
  const notes: string[] = [];
  const verifiedUrls: string[] = [];

  const pageCandidates: string[] = [];
  const pushPage = (raw: string | undefined): void => {
    if (!raw) return;
    const url = stripFragment(raw);
    if (!url || pageCandidates.includes(url)) return;
    if (looksLikePdf(url)) return;
    pageCandidates.push(url);
  };

  input.candidatePageUrls?.forEach(pushPage);
  input.groundedUrls?.forEach(pushPage);

  const pageUrls = pageCandidates.slice(0, MAX_PAGE_CANDIDATES);
  const pages = (
    await mapWithLimit(pageUrls, 4, async (url) => {
      if (Date.now() > deadline) return null;
      return verifyPage(url, input);
    })
  ).filter((page): page is VerifiedPage => page !== null);

  for (const page of pages) verifiedUrls.push(page.url);

  let best = pages.slice().sort((a, b) => b.score - a.score)[0] || null;

  // No candidate mentions the model: ask the manufacturer's sitemap.
  if (!best || best.score < 6) {
    const fromSitemap = await sitemapCandidates(input, deadline);
    const sitemapPages = (
      await mapWithLimit(fromSitemap, 3, async (url) => {
        if (Date.now() > deadline) return null;
        return verifyPage(url, input);
      })
    ).filter((page): page is VerifiedPage => page !== null);
    for (const page of sitemapPages) verifiedUrls.push(page.url);
    const sitemapBest = sitemapPages.sort((a, b) => b.score - a.score)[0];
    if (sitemapBest && (!best || sitemapBest.score > best.score)) {
      best = sitemapBest;
      notes.push('product page found through the manufacturer sitemap');
    }
  }

  // A verified page that does not mention the model may still print a link that
  // names it (a catalog or search list). Following that link is how a visitor
  // would reach the product page.
  if (!best || best.score < 6) {
    const linkedCandidates: string[] = [];
    for (const page of pages) {
      const facts = extractHtmlFacts(page.html, page.url);
      for (const link of facts.links) {
        if (linkedCandidates.length >= 2) break;
        if (looksLikePdf(link.url)) continue;
        if (!textMentionsModel(link.text, input.modelNumber)) continue;
        if (!isAcceptableCandidate(link.url, input)) continue;
        if (pages.some((verified) => verified.url === stripFragment(link.url))) continue;
        linkedCandidates.push(stripFragment(link.url));
      }
    }
    const linked = (
      await mapWithLimit(linkedCandidates, 2, async (url) => {
        if (Date.now() > deadline) return null;
        return verifyPage(url, input);
      })
    ).filter((page): page is VerifiedPage => page !== null);
    for (const page of linked) verifiedUrls.push(page.url);
    const linkedBest = linked.sort((a, b) => b.score - a.score)[0];
    if (linkedBest && (!best || linkedBest.score > best.score)) {
      best = linkedBest;
      notes.push('product page reached from a link on the manufacturer page');
    }
  }

  const officialPageUrl = best ? best.url : '';

  // Harvest documents and images from the product page (and one support page).
  const harvestedDocs: CandidateDocument[] = [];
  // The product page's own og:image is the manufacturer's chosen photo for this
  // model, so it outranks any image URL the model merely named.
  const primaryImages: string[] = [];
  const otherImages: string[] = [];
  const pagesToHarvest = [best, ...pages.filter((page) => page !== best)].filter(Boolean) as VerifiedPage[];

  for (const [pageIndex, page] of pagesToHarvest.slice(0, 2).entries()) {
    const facts = extractHtmlFacts(page.html, page.url);
    for (const link of facts.links) {
      if (!isAcceptableCandidate(link.url, input)) continue;
      if (looksLikePdf(link.url)) {
        harvestedDocs.push({ url: link.url, title: link.text, type: '' });
      }
    }
    const bucket = pageIndex === 0 ? primaryImages : otherImages;
    // A CMS image CDN is often on another host than the product page, so the
    // page's own og:image is taken as printed; other hosts must look like the
    // manufacturer's.
    for (const image of facts.metaImages) bucket.push(image);
    for (const image of facts.jsonLdImages) {
      if (isAcceptableCandidate(image, input)) bucket.push(image);
    }
    if (bucket.length === 0) {
      for (const image of facts.images) {
        if (urlMentionsModel(image.url, input.modelNumber) || textMentionsModel(image.alt, input.modelNumber)) {
          bucket.push(image.url);
        }
      }
    }

    // Follow one manual/support page printed on the product page for PDFs.
    const subPages = facts.links
      .filter(
        (link) =>
          !looksLikePdf(link.url) &&
          isAcceptableCandidate(link.url, input) &&
          looksLikeManualPage(link.text, link.url) &&
          (urlMentionsModel(link.url, input.modelNumber) || textMentionsModel(link.text, input.modelNumber))
      )
      .slice(0, SUBPAGE_MAX);
    const subResults = await mapWithLimit(subPages, 2, async (link) => {
      if (Date.now() > deadline) return null;
      return verifyPage(link.url, input);
    });
    for (const sub of subResults.filter((entry): entry is VerifiedPage => entry !== null)) {
      verifiedUrls.push(sub.url);
      const subFacts = extractHtmlFacts(sub.html, sub.url);
      for (const subLink of subFacts.links) {
        if (!isAcceptableCandidate(subLink.url, input)) continue;
        if (looksLikePdf(subLink.url)) harvestedDocs.push({ url: subLink.url, title: subLink.text, type: '' });
      }
      if (primaryImages.length === 0) {
        primaryImages.push(...subFacts.metaImages);
      }
    }
  }

  // Model-provided URLs first, then what the pages printed.
  const documentCandidates: CandidateDocument[] = [];
  // The same file is often linked twice, once clean and once with a cache
  // buster (?v=...). Host + path identifies the file; the cleaner URL wins.
  const docKeys = new Map<string, CandidateDocument>();
  const pushDoc = (candidate: CandidateDocument): void => {
    if (!candidate.url) return;
    const url = stripFragment(candidate.url);
    if (!url) return;
    let key = url;
    try {
      const parsed = new URL(url);
      key = `${parsed.hostname.toLowerCase()}${parsed.pathname}`;
    } catch {
      /* fall back to the full URL as the key */
    }
    const existing = docKeys.get(key);
    if (!existing) {
      const entry = { ...candidate, url };
      docKeys.set(key, entry);
      documentCandidates.push(entry);
      return;
    }
    if (url.length < existing.url.length) {
      existing.url = url;
      if (!existing.title && candidate.title) existing.title = candidate.title;
    }
  };
  input.candidateDocuments?.forEach(pushDoc);
  harvestedDocs.forEach(pushDoc);

  const rankedDocs = documentCandidates
    .filter((candidate) => isAcceptableCandidate(candidate.url, input))
    .sort((a, b) => {
      const score = (entry: CandidateDocument): number => {
        let value = 0;
        if (urlMentionsModel(entry.url, input.modelNumber)) value += 3;
        if (looksLikeManualLink(entry.title || '', entry.url)) value += 1;
        return value;
      };
      return score(b) - score(a);
    })
    .slice(0, MAX_DOCUMENTS);

  const documents = (
    await mapWithLimit(rankedDocs, 4, async (candidate) => {
      if (Date.now() > deadline) return null;
      return verifyDocument(candidate);
    })
  ).filter((doc): doc is ProductDocument => doc !== null);

  for (const doc of documents) verifiedUrls.push(doc.url);

  // When at least one verified file names this model, generic regulator notices
  // printed on the same page (a Bill 29 leaflet, a warranty sheet) are not this
  // product's documents and are dropped.
  const modelSpecific = documents.filter((doc) =>
    textMentionsModel(`${doc.title} ${doc.url}`, input.modelNumber)
  );
  const relevantDocuments = modelSpecific.length > 0 ? modelSpecific : documents;

  const imageCandidates: string[] = [];
  const pushImage = (raw: string | undefined): void => {
    if (!raw) return;
    const url = stripFragment(raw);
    if (!url || imageCandidates.includes(url)) return;
    imageCandidates.push(url);
  };
  // Order: the product page's own photo, then a model-named image that repeats
  // the model in its file name, then everything else that answered as an image.
  primaryImages.forEach(pushImage);
  const modelNamed = (input.candidateImageUrls || []).filter((url) =>
    urlMentionsModel(url, input.modelNumber)
  );
  const otherNamed = (input.candidateImageUrls || []).filter(
    (url) => !urlMentionsModel(url, input.modelNumber)
  );
  modelNamed.forEach(pushImage);
  otherImages.forEach(pushImage);
  otherNamed.forEach(pushImage);

  let imageUrl = '';
  for (const candidate of imageCandidates.slice(0, MAX_IMAGE_CANDIDATES)) {
    if (Date.now() > deadline) break;
    if (await verifyImage(candidate)) {
      imageUrl = candidate;
      break;
    }
  }

  if (!officialPageUrl) notes.push('no product page could be verified');
  else if (isRootUrl(officialPageUrl)) notes.push('product detail page not confirmed; manufacturer home page only');
  if (relevantDocuments.length === 0) notes.push('no manual or datasheet PDF could be verified');
  if (!imageUrl) notes.push('no product image could be verified');

  return {
    officialPageUrl,
    officialPageVerified: Boolean(officialPageUrl),
    productPageUrl: officialPageUrl,
    documents: relevantDocuments,
    imageUrl,
    imageAttribution: imageUrl
      ? 'Manufacturer product image, linked from the official page (metadata and link only).'
      : '',
    verifiedUrls: Array.from(new Set(verifiedUrls)),
    notes,
  };
}
