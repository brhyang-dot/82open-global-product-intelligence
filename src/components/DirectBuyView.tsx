/**
 * Cross-border shopping hazards in the browser — `/direct-buy` and its
 * platform / substance / category hubs.
 *
 * The server rendered the same facts into the shell for crawlers; this view is
 * what a reader gets after hydration. Rows come from `/api/direct-buy`, which
 * derives them from the recall records and the 소비자24 inspection rows with
 * the exact same functions used for the server render (src/data/directBuy.ts).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, Info, ShieldAlert } from 'lucide-react';
import type { AppView, UILanguage } from '../types';
import { directBuyCopy } from '../data/directBuyCopy';
import {
  directBuyAgencyLabel,
  directBuyCategoryLabel,
  directBuyPlatformLabel,
  directBuyRowItemEn,
  directBuySubstanceLabel,
  type DirectBuyCategoryId,
  type DirectBuyMeasure,
} from '../data/directBuy';
import { langPrefix } from '../i18n/languages';

export interface DirectBuyRowView {
  id: string;
  kind: 'recall' | 'consumer24';
  source: string;
  agencyKey: string;
  agencyPublished: string;
  publishedAt: string;
  platformIds: string[];
  substanceIds: string[];
  categoryId: DirectBuyCategoryId;
  item: string;
  productName: string;
  measure: DirectBuyMeasure;
  rawResult: string;
  sourceUrl: string;
  recallId?: string;
  originalLang: 'ko' | 'en';
}

interface Counts {
  all: number;
  english: number;
  korean: number;
}

interface FacetItem {
  key: string;
  count: number;
}

interface Facets {
  platforms: FacetItem[];
  substances: FacetItem[];
  categories: FacetItem[];
}

interface HubRef {
  kind: 'platform' | 'substance' | 'category';
  key: string;
  count: number;
}

interface DirectBuyResponse {
  total: number;
  grandTotal: number;
  counts: Counts;
  englishOnly: boolean;
  page: number;
  pages: number;
  limit: number;
  facets: Facets;
  hubs: HubRef[];
  rows: DirectBuyRowView[];
  generatedAt: string;
}

interface DirectBuyViewProps {
  lang: UILanguage;
  hub: { kind: 'platform' | 'substance' | 'category'; key: string } | null;
  onNavigate: (view: AppView) => void;
  onOpenRecall: (recallId: string) => void;
}

interface FilterState {
  platform: string;
  substance: string;
  category: string;
  q: string;
  page: number;
  /** English-language pages: true = English-origin records only (the default); false = include Korean agency records. */
  englishOnly: boolean;
}

function readFilter(lang: UILanguage): FilterState {
  const base: FilterState = { platform: '', substance: '', category: '', q: '', page: 1, englishOnly: lang !== 'ko' };
  if (typeof window === 'undefined') return base;
  const params = new URLSearchParams(window.location.search);
  const page = Number(params.get('page'));
  return {
    ...base,
    platform: params.get('platform') || '',
    substance: params.get('substance') || '',
    category: params.get('category') || '',
    q: params.get('q') || '',
    page: Number.isFinite(page) && page > 0 ? Math.floor(page) : 1,
    // `englishOnly=0` is the only non-default value; the Korean page always lists everything.
    englishOnly: lang !== 'ko' && params.get('englishOnly') !== '0',
  };
}

function writeFilter(next: FilterState, lang: UILanguage): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  const put = (key: string, value: string) => {
    if (value) url.searchParams.set(key, value);
    else url.searchParams.delete(key);
  };
  put('platform', next.platform);
  put('substance', next.substance);
  put('category', next.category);
  put('q', next.q);
  put('page', next.page > 1 ? String(next.page) : '');
  put('englishOnly', lang !== 'ko' && !next.englishOnly ? '0' : '');
  window.history.replaceState({}, '', `${url.pathname}${url.search}`);
}

export default function DirectBuyView({ lang, hub, onNavigate, onOpenRecall }: DirectBuyViewProps) {
  const copy = directBuyCopy(lang);
  const ko = lang === 'ko';
  const prefix = langPrefix(lang);

  const [filter, setFilter] = useState<FilterState>(() => readFilter(lang));
  const [data, setData] = useState<DirectBuyResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  // Reset the local filter when a hub page or the language is opened.
  useEffect(() => {
    setFilter(readFilter(lang));
  }, [hub?.kind, hub?.key, lang]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    const params = new URLSearchParams();
    if (hub) {
      params.set('hubKind', hub.kind);
      params.set('hubKey', hub.key);
    } else {
      if (filter.platform) params.set('platform', filter.platform);
      if (filter.substance) params.set('substance', filter.substance);
      if (filter.category) params.set('category', filter.category);
      if (filter.q) params.set('q', filter.q);
    }
    if (lang !== 'ko') params.set('englishOnly', filter.englishOnly ? '1' : '0');
    params.set('page', String(filter.page));
    params.set('lang', lang === 'ko' ? 'ko' : 'en');
    fetch(`/api/direct-buy?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((json: DirectBuyResponse) => setData(json))
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setError(true);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [lang, hub, filter]);

  const applyFilter = useCallback(
    (patch: Partial<FilterState>) => {
      setFilter((prev) => {
        const next = { ...prev, ...patch, page: patch.page ?? 1 };
        writeFilter(next, lang);
        return next;
      });
    },
    [lang]
  );

  const basePath = hub
    ? `${prefix}/direct-buy/${hub.kind}/${encodeURIComponent(hub.key)}`
    : `${prefix}/direct-buy`;

  const hubTitle = useMemo(() => {
    if (!hub) return copy.indexTitle;
    const name =
      hub.kind === 'platform'
        ? directBuyPlatformLabel(hub.key, lang)
        : hub.kind === 'substance'
        ? directBuySubstanceLabel(hub.key, lang)
        : directBuyCategoryLabel(hub.key, lang);
    return hub.kind === 'platform'
      ? copy.platformHubTitle(name)
      : hub.kind === 'substance'
      ? copy.substanceHubTitle(name)
      : copy.categoryHubTitle(name);
  }, [hub, lang, copy]);

  const hubLead = useMemo(() => {
    if (!hub || !data) return copy.summaryLine;
    const name =
      hub.kind === 'platform'
        ? directBuyPlatformLabel(hub.key, lang)
        : hub.kind === 'substance'
        ? directBuySubstanceLabel(hub.key, lang)
        : directBuyCategoryLabel(hub.key, lang);
    return hub.kind === 'platform'
      ? copy.platformHubLead(name, data.total)
      : hub.kind === 'substance'
      ? copy.substanceHubLead(name, data.total)
      : copy.categoryHubLead(name, data.total);
  }, [hub, data, lang, copy]);

  const facets = data?.facets;
  const rows = data?.rows || [];
  const pages = data?.pages || 1;
  const page = data?.page || filter.page;

  const chip = (
    label: string,
    count: number,
    active: boolean,
    onClick: () => void
  ) => (
    <button
      key={label}
      type="button"
      onClick={onClick}
      className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer transition-colors ${
        active
          ? 'border-blue-700 bg-blue-50 text-blue-700 font-semibold'
          : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'
      }`}
    >
      {label} <span className="text-slate-400 tabular-nums">{count}</span>
    </button>
  );

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <a
          href={`${prefix}/recall`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('recall');
          }}
          className="text-slate-500 hover:text-blue-700"
        >
          {copy.recallLink}
        </a>
        <span className="text-slate-300">·</span>
        <a
          href={`${prefix}/stats`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('stats');
          }}
          className="text-slate-500 hover:text-blue-700"
        >
          {copy.statsLink}
        </a>
        <span className="text-slate-300">·</span>
        <a
          href={`${prefix}/check`}
          onClick={(e) => {
            e.preventDefault();
            onNavigate('check');
          }}
          className="text-slate-500 hover:text-blue-700"
        >
          {copy.checkLink}
        </a>
      </div>

      <header className="space-y-2">
        <p className="text-[11px] font-semibold tracking-wide uppercase text-slate-500">82OPEN · {copy.eyebrow}</p>
        <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-slate-900 leading-snug">
          {hubTitle}
        </h1>
        {!hub && <p className="text-sm font-semibold text-blue-700">{copy.subtitle}</p>}
        <p className="text-sm text-slate-600 leading-relaxed">{hubLead}</p>
        {hub && (
          <p className="text-sm">
            <a
              href={`${prefix}/direct-buy`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate('directBuy');
              }}
              className="text-blue-700 hover:underline"
            >
              ← {copy.hubBackToIndex}
            </a>
          </p>
        )}
      </header>

      {!hub && facets && (
        <section aria-label={ko ? '빠른 필터' : 'Quick filters'} className="rounded-xl border border-slate-200 bg-white p-3 sm:p-4 space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => applyFilter({ platform: '', substance: '', category: '', q: '' })}
              className={`px-2.5 py-1 rounded-full text-xs border cursor-pointer ${
                !filter.platform && !filter.substance && !filter.category
                  ? 'border-blue-700 bg-blue-50 text-blue-700 font-semibold'
                  : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'
              }`}
            >
              {copy.chipAll}
            </button>
            <input
              value={filter.q}
              onChange={(e) => {
                const value = e.target.value;
                setFilter((prev) => {
                  const next = { ...prev, q: value, page: 1 };
                  return next;
                });
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') applyFilter({ q: filter.q });
              }}
              placeholder={copy.searchPlaceholder}
              className="flex-1 min-w-[180px] px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
            />
            <button
              type="button"
              onClick={() => applyFilter({ q: filter.q })}
              className="px-3 py-1.5 text-xs font-semibold bg-blue-700 text-white rounded-lg cursor-pointer hover:bg-blue-800"
            >
              {ko ? '검색' : 'Search'}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 w-12 shrink-0">{copy.chipPlatform}</span>
            {facets.platforms.slice(0, 8).map((item) =>
              chip(directBuyPlatformLabel(item.key, lang), item.count, filter.platform === item.key, () =>
                applyFilter({ platform: filter.platform === item.key ? '' : item.key })
              )
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 w-12 shrink-0">{copy.chipSubstance}</span>
            {facets.substances.slice(0, 10).map((item) =>
              chip(directBuySubstanceLabel(item.key, lang), item.count, filter.substance === item.key, () =>
                applyFilter({ substance: filter.substance === item.key ? '' : item.key })
              )
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-slate-500 w-12 shrink-0">{copy.chipCategory}</span>
            {facets.categories.slice(0, 6).map((item) =>
              chip(directBuyCategoryLabel(item.key, lang), item.count, filter.category === item.key, () =>
                applyFilter({ category: filter.category === item.key ? '' : item.key })
              )
            )}
          </div>
        </section>
      )}

      {!ko && data && (
        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Record language">
          <button
            type="button"
            aria-pressed={filter.englishOnly}
            onClick={() => applyFilter({ englishOnly: true })}
            className={`px-3 py-1 rounded-full text-xs border cursor-pointer transition-colors ${
              filter.englishOnly
                ? 'border-blue-700 bg-blue-50 text-blue-700 font-semibold'
                : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'
            }`}
          >
            {copy.scopeEnglish(data.counts.english)}
          </button>
          <button
            type="button"
            aria-pressed={!filter.englishOnly}
            onClick={() => applyFilter({ englishOnly: false })}
            className={`px-3 py-1 rounded-full text-xs border cursor-pointer transition-colors ${
              !filter.englishOnly
                ? 'border-blue-700 bg-blue-50 text-blue-700 font-semibold'
                : 'border-slate-300 bg-white text-slate-700 hover:border-blue-400'
            }`}
          >
            {copy.scopeIncludeKorean(data.counts.korean)}
          </button>
        </div>
      )}

      <p className="text-xs text-slate-500">
        {data ? (
          copy.scopeLine(rows.length, data.total, data.counts.all, data.counts.english, data.counts.korean)
        ) : loading ? (
          ko ? '불러오는 중…' : 'Loading…'
        ) : null}
      </p>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {ko ? '데이터를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' : 'Could not load the data. Please try again.'}
        </div>
      )}

      {!error && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="w-full text-[13px] border-collapse">
            <caption className="text-left text-[11px] text-slate-500 px-3 pt-2">{copy.tableCaption}</caption>
            <thead>
              <tr className="border-b border-slate-200 text-left text-slate-600">
                <th scope="col" className="px-2.5 py-2 font-semibold whitespace-nowrap">{copy.thPlatform}</th>
                <th scope="col" className="px-2.5 py-2 font-semibold">{copy.thProduct}</th>
                <th scope="col" className="px-2.5 py-2 font-semibold">{copy.thSubstance}</th>
                <th scope="col" className="px-2.5 py-2 font-semibold whitespace-nowrap">{copy.thMeasure}</th>
                <th scope="col" className="px-2.5 py-2 font-semibold whitespace-nowrap">{copy.thAgency}</th>
                <th scope="col" className="px-2.5 py-2 font-semibold whitespace-nowrap">{copy.thDate}</th>
                <th scope="col" className="px-2.5 py-2 font-semibold whitespace-nowrap">{copy.thSource}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.id} className="border-b border-slate-100 align-top">
                  <td className="px-2.5 py-2 text-slate-800">
                    {row.platformIds.length
                      ? row.platformIds.slice(0, 3).map((id) => directBuyPlatformLabel(id, lang)).join(' · ')
                      : ko
                      ? '미표기'
                      : 'Not stated'}
                  </td>
                  <td className="px-2.5 py-2">
                    {!ko && row.originalLang === 'ko' ? (
                      <>
                        <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
                          <span>{directBuyRowItemEn(row)}</span>
                          <span className="inline-block rounded-full border border-slate-300 px-1.5 text-[10px] font-normal text-slate-500 whitespace-nowrap">
                            {copy.koreanBadge}
                          </span>
                        </div>
                        {row.productName && (
                          <details className="mt-0.5">
                            <summary className="cursor-pointer text-[11px] text-slate-500">{copy.originalNameLabel}</summary>
                            <span lang="ko" className="text-slate-500 leading-snug break-words max-w-[260px] [overflow-wrap:anywhere]">
                              {row.productName}
                            </span>
                          </details>
                        )}
                      </>
                    ) : (
                      <>
                        <div className="font-semibold text-slate-900">{row.item || '—'}</div>
                        <div className="text-slate-600 leading-snug break-words max-w-[260px] [overflow-wrap:anywhere]">{row.productName}</div>
                      </>
                    )}
                  </td>
                  <td className="px-2.5 py-2 text-slate-800">
                    {row.substanceIds.length
                      ? row.substanceIds.slice(0, 4).map((id) => directBuySubstanceLabel(id, lang)).join(', ')
                      : ko
                      ? '원문 확인'
                      : 'See source'}
                  </td>
                  <td className="px-2.5 py-2 tabular-nums text-slate-900 max-w-[240px] break-words">
                    {ko ? row.measure.ko : row.measure.en}
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap text-slate-800">
                    {directBuyAgencyLabel(row.agencyKey, row.agencyPublished, ko ? 'ko' : 'en')}
                  </td>
                  <td className="px-2.5 py-2 whitespace-nowrap text-slate-600">{row.publishedAt}</td>
                  <td className="px-2.5 py-2 whitespace-nowrap">
                    <a
                      href={row.sourceUrl}
                      target="_blank"
                      rel="nofollow noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline"
                    >
                      {copy.sourceLink}
                      <ExternalLink size={12} />
                    </a>
                    {row.recallId && (
                      <>
                        {' · '}
                        <a
                          href={`${prefix}/recall/${encodeURIComponent(row.recallId)}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onOpenRecall(row.recallId as string);
                          }}
                          className="text-blue-700 hover:underline"
                        >
                          {ko ? '리콜 공표' : 'Recall notice'}
                        </a>
                      </>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && !rows.length && (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-sm text-slate-500">
                    {copy.empty}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {pages > 1 && (
        <nav aria-label="Pagination" className="flex flex-wrap items-center gap-1 text-sm">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => applyFilter({ page: page - 1 })}
            className="px-2 py-1 rounded border border-slate-200 disabled:opacity-40 cursor-pointer"
          >
            {copy.pagePrev}
          </button>
          {Array.from({ length: pages }, (_, i) => i + 1)
            .filter((n) => n === 1 || n === pages || Math.abs(n - page) <= 2)
            .map((n) =>
              n === page ? (
                <strong key={n} className="px-2 py-1">
                  {n}
                </strong>
              ) : (
                <button
                  key={n}
                  type="button"
                  onClick={() => applyFilter({ page: n })}
                  className="px-2 py-1 rounded border border-slate-200 text-blue-700 cursor-pointer"
                >
                  {n}
                </button>
              )
            )}
          <button
            type="button"
            disabled={page >= pages}
            onClick={() => applyFilter({ page: page + 1 })}
            className="px-2 py-1 rounded border border-slate-200 disabled:opacity-40 cursor-pointer"
          >
            {copy.pageNext}
          </button>
        </nav>
      )}

      {data && data.hubs.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-base font-bold text-slate-900">{copy.hubOthersTitle}</h2>
          <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-sm">
            {data.hubs
              .filter((item) => !hub || item.kind !== hub.kind || item.key !== hub.key)
              .map((item) => (
                <a
                  key={`${item.kind}:${item.key}`}
                  href={`${prefix}/direct-buy/${item.kind}/${item.key}`}
                  className="text-blue-700 hover:underline"
                >
                  {item.kind === 'platform'
                    ? directBuyPlatformLabel(item.key, lang)
                    : item.kind === 'substance'
                    ? directBuySubstanceLabel(item.key, lang)
                    : directBuyCategoryLabel(item.key, lang)}{' '}
                  <span className="text-slate-400">({item.count})</span>
                </a>
              ))}
          </div>
        </section>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
          <Info size={16} className="text-slate-500" />
          {copy.howToReadTitle}
        </h2>
        <ul className="list-disc pl-5 text-[13px] text-slate-600 space-y-1 leading-relaxed">
          {copy.howToRead.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        <h3 className="text-sm font-bold text-slate-900 pt-2">{copy.thresholdTitle}</h3>
        <p className="text-[13px] text-slate-600 leading-relaxed">{copy.thresholdBody}</p>
      </section>

      <section className="space-y-2">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-1.5">
          <ShieldAlert size={16} className="text-slate-500" />
          {copy.faqTitle}
        </h2>
        <dl className="space-y-2">
          {copy.faq.map((item) => (
            <div key={item.q} className="rounded-lg border border-slate-200 bg-white p-3">
              <dt className="text-sm font-semibold text-slate-900">{item.q}</dt>
              <dd className="text-[13px] text-slate-600 mt-1 leading-relaxed">{item.a}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="space-y-1.5">
        <h2 className="text-sm font-bold text-slate-900">{copy.notesTitle}</h2>
        <ul className="list-disc pl-5 text-xs text-slate-500 space-y-0.5">
          {copy.notes.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
        {copy.sourceLanguageNote && <p className="text-xs text-slate-500">{copy.sourceLanguageNote}</p>}
      </section>

      <p className="text-xs text-slate-500 leading-relaxed">
        {copy.vowLine}{' '}
        <a href="https://vow.ai.kr/ask" target="_blank" rel="noopener noreferrer" className="text-blue-700 hover:underline">
          {copy.vowLink}
        </a>
      </p>
    </div>
  );
}
