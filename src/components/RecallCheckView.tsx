/**
 * "Is my product recalled?" — `/check`.
 *
 * One field, one answer. The comparison runs in the server (`/api/recall-check`)
 * against every notice the site holds, and the answer says which of the two things
 * it means: an alert naming this identifier, or nothing in *the collected record* —
 * with the count, the last publication date and the authorities that were compared
 * printed beside it, because "not in our data" is not "safe".
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, CheckCircle2, ExternalLink, Loader2, Search, ShieldAlert, X } from 'lucide-react';
import type { AppView, UILanguage } from '../types';
import { langPrefix } from '../i18n/languages';
import { p1Copy } from '../data/portalP1Copy';
import { labelIn, type Label } from '../data/recallLabels';
import RecallSectionNav from './RecallSectionNav';

type CheckReason = 'gtin' | 'model' | 'brand' | 'name' | 'text';

interface CheckHit {
  recallId: string;
  title: string;
  summary: string;
  publishedAt: string;
  source: string;
  sourceLabel: string;
  sourceUrl: string;
  riskTypes: string[];
  brand?: string;
  model?: string;
  barcode?: string;
  matchState: 'matched' | 'probable' | 'unmatched';
  reason: CheckReason;
  score: number;
  path: string;
}

interface CheckResult {
  query: string;
  checkedAt: string;
  state: 'match' | 'similar' | 'none';
  total: number;
  latest: string;
  agencies: Array<{ id: string; label: Label; count: number; url: string }>;
  hits: CheckHit[];
  gtinQuery: boolean;
}

interface RecallCheckViewProps {
  lang: UILanguage;
  onNavigate: (view: AppView) => void;
  onOpenRecall: (recallId: string) => void;
}

function initialQuery(): string {
  if (typeof window === 'undefined') return '';
  return new URLSearchParams(window.location.search).get('q') || '';
}

export default function RecallCheckView({ lang, onNavigate, onOpenRecall }: RecallCheckViewProps) {
  const copy = p1Copy(lang);
  const [query, setQuery] = useState(initialQuery);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fallbackAgencies, setFallbackAgencies] = useState<CheckResult['agencies']>([]);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const runCheck = useCallback(
    async (raw: string) => {
      const value = raw.trim();
      if (value.length < 2) {
        setError(value ? copy.checkErrorShort : copy.checkErrorEmpty);
        setResult(null);
        return;
      }
      setLoading(true);
      setError(null);
      if (typeof window !== 'undefined') {
        window.history.replaceState(
          {},
          '',
          `${window.location.pathname}?q=${encodeURIComponent(value)}`
        );
      }
      try {
        const res = await fetch(`/api/recall-check?q=${encodeURIComponent(value)}&lang=${lang}`);
        const body = (await res.json().catch(() => ({}))) as { result?: CheckResult; message?: string };
        if (!res.ok || !body.result) {
          setError(body.message || copy.checkErrorFailed);
          setResult(null);
          return;
        }
        setResult(body.result);
        document.dispatchEvent(
          new CustomEvent('osint-event', {
            detail: { name: 'recall_check', params: { state: body.result.state, query: value } },
          })
        );
      } catch {
        setError(copy.checkErrorFailed);
        setResult(null);
      } finally {
        setLoading(false);
      }
    },
    [copy, lang]
  );

  // The authority list is part of the page, not only of an answer, so it is shown
  // before the first search too.
  useEffect(() => {
    fetch('/api/stats')
      .then((res) => (res.ok ? res.json() : null))
      .then((body: { stats?: { agencies: CheckResult['agencies'] } } | null) => {
        if (body?.stats?.agencies) setFallbackAgencies(body.stats.agencies);
      })
      .catch(() => undefined);
  }, []);

  // A link with ?q= reopens the same result; the server already rendered it for a
  // reader without JavaScript, this is the hydrated version of that answer.
  useEffect(() => {
    const q = initialQuery();
    if (q.trim().length >= 2) void runCheck(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const prefix = langPrefix(lang);
  const checkedAt = result ? `${result.checkedAt.replace('T', ' ').slice(0, 16)} UTC` : '';
  const tone =
    result?.state === 'match'
      ? 'bg-rose-50 border-rose-200 text-rose-900'
      : result?.state === 'similar'
      ? 'bg-amber-50 border-amber-200 text-amber-900'
      : 'bg-slate-50 border-slate-200 text-slate-700';
  const heading =
    result?.state === 'match'
      ? copy.checkStateMatch
      : result?.state === 'similar'
      ? copy.checkStateSimilar
      : copy.checkStateNone;
  const body =
    result?.state === 'match'
      ? copy.checkMatchBody(result.hits.length)
      : result?.state === 'similar'
      ? copy.checkSimilarBody(result.hits.length)
      : result
      ? copy.checkNoneBody(checkedAt, result.total, result.latest)
      : '';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <RecallSectionNav lang={lang} active="check" onNavigate={onNavigate} />

      <header className="space-y-2">
        <p className="text-[11px] uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
          <ShieldAlert size={13} className="text-blue-700" /> {copy.checkEyebrow}
        </p>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{copy.checkTitle}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">{copy.checkIntro}</p>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void runCheck(query);
        }}
        className="space-y-2"
      >
        <label htmlFor="recall-check-input" className="block text-[11px] font-semibold text-slate-600">
          {copy.checkLabel}
        </label>
        <div className="flex flex-col sm:flex-row items-stretch gap-2">
          <div className="relative flex-1 min-w-0">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              id="recall-check-input"
              ref={inputRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={copy.checkPlaceholder}
              autoComplete="off"
              spellCheck={false}
              className="w-full pl-9 pr-9 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:border-blue-500 break-words"
            />
            {query ? (
              <button
                type="button"
                aria-label={copy.checkClear}
                onClick={() => {
                  setQuery('');
                  setResult(null);
                  setError(null);
                  if (typeof window !== 'undefined') {
                    window.history.replaceState({}, '', window.location.pathname);
                  }
                  inputRef.current?.focus();
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X size={14} />
              </button>
            ) : null}
          </div>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
          >
            {loading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
            {copy.checkButton}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="text-[11px] text-slate-500">{copy.checkExamplesTitle}</span>
          {copy.checkExamples.map((example) => (
            <button
              key={example.value}
              type="button"
              onClick={() => {
                setQuery(example.value);
                void runCheck(example.value);
              }}
              className="text-[11px] px-2 py-1 rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:border-blue-300 hover:text-blue-800 cursor-pointer"
            >
              {example.label}: <span className="font-mono">{example.value}</span>
            </button>
          ))}
        </div>
      </form>

      {error ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-3.5 text-sm text-amber-900">{error}</div>
      ) : null}

      {loading && !result ? (
        <p className="text-sm text-slate-500 flex items-center gap-2">
          <Loader2 size={14} className="animate-spin" /> {copy.checkLoading}
        </p>
      ) : null}

      {result ? (
        <section className="space-y-3">
          <div className={`border rounded-xl p-4 space-y-2 ${tone}`}>
            <p className="text-[11px] font-mono opacity-70 break-all">{result.query}</p>
            <h2 className="text-sm sm:text-base font-bold leading-snug flex items-start gap-1.5">
              {result.state === 'match' ? (
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              ) : result.state === 'similar' ? (
                <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              ) : (
                <CheckCircle2 size={16} className="mt-0.5 shrink-0" />
              )}
              <span className="break-words">{heading}</span>
            </h2>
            <p className="text-[13px] leading-relaxed break-words">{body}</p>
            {result.state === 'none' ? (
              <div className="text-[12px] leading-relaxed space-y-1.5">
                <p>{copy.checkNoneNext}</p>
                <a
                  href={`${prefix}/recall?q=${encodeURIComponent(result.query)}`}
                  className="inline-block font-semibold text-blue-700 hover:underline"
                >
                  {copy.checkSearchInRecall}
                </a>
              </div>
            ) : null}
          </div>

          {result.hits.length ? (
            <ul className="space-y-2">
              {result.hits.map((hit) => (
                <li key={hit.recallId} className="bg-white border border-slate-200 rounded-xl p-3.5 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-700">
                      {copy.checkReason[hit.reason]}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">{hit.publishedAt}</span>
                    <span className="text-[11px] text-slate-600">{hit.sourceLabel}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenRecall(hit.recallId)}
                    className="text-left text-sm font-semibold text-slate-900 leading-snug hover:text-blue-700 break-words cursor-pointer"
                  >
                    {hit.title}
                  </button>
                  {hit.riskTypes.length ? (
                    <p className="text-[11px] text-rose-700 break-words">{hit.riskTypes.join(' · ')}</p>
                  ) : null}
                  {hit.model || hit.barcode || hit.brand ? (
                    <p className="text-[11px] font-mono text-slate-500 break-all">
                      {[
                        hit.brand && `${copy.checkHitBrand} ${hit.brand}`,
                        hit.model && `${copy.checkHitModel} ${hit.model}`,
                        hit.barcode && `${copy.checkHitBarcode} ${hit.barcode}`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-3 text-[11px] pt-0.5">
                    <button
                      type="button"
                      onClick={() => onOpenRecall(hit.recallId)}
                      className="font-semibold text-blue-700 hover:underline cursor-pointer"
                    >
                      {copy.checkHitDetail}
                    </button>
                    <a
                      href={hit.sourceUrl}
                      target="_blank"
                      rel="nofollow noopener noreferrer"
                      className="inline-flex items-center gap-1 text-slate-600 hover:text-slate-900 hover:underline"
                    >
                      {copy.checkHitOriginal} <ExternalLink size={10} />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          ) : null}

          <div className="text-[11px] text-slate-500 space-y-1">
            <p className="font-mono">
              {copy.checkDatasetLine(result.total, result.latest)} · {copy.checkCheckedAt} {checkedAt}
            </p>
            {result.gtinQuery ? <p>{copy.checkGtinNote}</p> : null}
            <p>{copy.checkShareHint}</p>
          </div>
        </section>
      ) : null}

      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2">
        <h2 className="text-sm font-bold text-slate-900">{copy.checkGuideTitle}</h2>
        <ul className="text-[12px] text-slate-600 space-y-1.5 list-disc pl-4 leading-relaxed">
          {copy.checkGuide.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2">
        <h2 className="text-sm font-bold text-slate-900">{copy.checkAgenciesTitle}</h2>
        <ul className="text-[12px] text-slate-600 space-y-1.5">
          {(result?.agencies || fallbackAgencies).map((agency) => (
            <li key={agency.id} className="flex flex-wrap items-center gap-1.5">
              <a
                href={agency.url}
                target="_blank"
                rel="nofollow noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-blue-700 hover:underline break-words"
              >
                {labelIn(agency.label, lang)} <ExternalLink size={10} />
              </a>
              <span className="text-slate-500">— {copy.checkAgencyLine(agency.count)}</span>
            </li>
          ))}
        </ul>
        <p className="text-[11px] text-slate-500 leading-relaxed pt-1">{copy.checkDisclaimer}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px]">
          <a href={`${prefix}/stats`} className="font-semibold text-blue-700 hover:underline">
            {copy.checkGoStats}
          </a>
        </div>
      </section>
    </div>
  );
}
