import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  CheckCircle2,
  ExternalLink,
  FileText,
  Loader2,
  PlusCircle,
  RotateCcw,
  Search,
  Sparkles,
} from 'lucide-react';
import type { OsintLookupDraft, OsintLookupResponse, UILanguage } from '../types';
import { CATEGORY_LABELS, msg } from '../i18n/translations';
import { productPath } from '../router';
import { safeExternalHref } from '../utils/urlSafety';

interface MissingModelLookupProps {
  lang: UILanguage;
  /** The identifier the visitor searched for and the catalog could not match. */
  query: string;
  /** Opens the manual "import an official source" view. */
  onImportSource: () => void;
}

type Phase = 'idle' | 'loading' | 'preview' | 'registering' | 'notfound' | 'error';

interface LookupError {
  key: string;
  detail?: string;
}

const MAX_PREVIEW_SPECS = 8;

function mapLookupError(status: number, code: string | undefined): LookupError {
  if (status === 429) {
    return { key: code === 'RATE_LIMITED' ? 'lookup.busy' : 'lookup.dailyLimit' };
  }
  if (status === 503 && code === 'AI_NOT_CONFIGURED') return { key: 'lookup.unavailable' };
  if (status === 400) return { key: 'lookup.failed' };
  return { key: 'lookup.failed' };
}

/**
 * The "missing model" loop: a search with no match offers a lookup on official
 * sources, shows what the AI found as a preview with its sources, and adds it to
 * the catalog only when the visitor presses [Add to the catalog]. The record is
 * published as an unverified AI draft, so the site never presents it as checked.
 */
export default function MissingModelLookup({ lang, query, onImportSource }: MissingModelLookupProps) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [draft, setDraft] = useState<OsintLookupDraft | null>(null);
  const [draftToken, setDraftToken] = useState<string | null>(null);
  const [registerable, setRegisterable] = useState(true);
  const [error, setError] = useState<LookupError | null>(null);

  // A new search is a new question: drop any preview belonging to the old one.
  useEffect(() => {
    setPhase('idle');
    setDraft(null);
    setDraftToken(null);
    setRegisterable(true);
    setError(null);
  }, [query]);

  const runLookup = async () => {
    setPhase('loading');
    setError(null);
    setDraft(null);
    setDraftToken(null);

    document.dispatchEvent(
      new CustomEvent('osint-event', {
        detail: { name: 'osint_lookup_requested', params: { query } },
      })
    );

    try {
      const res = await fetch('/api/products/lookup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, lang }),
      });
      const data = (await res.json()) as OsintLookupResponse & { error?: string };

      if (!res.ok) {
        setError(mapLookupError(res.status, data.error));
        setPhase('error');
        return;
      }
      if (!data.found || !data.draft) {
        setPhase('notfound');
        return;
      }

      setDraft(data.draft);
      setDraftToken(data.draftToken || null);
      setRegisterable(data.registerable !== false && Boolean(data.draftToken));
      setPhase('preview');

      document.dispatchEvent(
        new CustomEvent('osint-event', {
          detail: {
            name: 'osint_lookup_found',
            params: { query, model: data.draft.modelNumber, confidence: data.draft.confidence },
          },
        })
      );
    } catch {
      setError({ key: 'lookup.failed' });
      setPhase('error');
    }
  };

  const registerDraft = async () => {
    if (!draftToken) return;
    setPhase('registering');
    setError(null);
    try {
      const res = await fetch('/api/products/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftToken, lang }),
      });
      const data = (await res.json()) as { ok?: boolean; id?: string; path?: string; error?: string };

      if (!res.ok || !data.ok || !data.id) {
        setError(
          data.error === 'DRAFT_EXPIRED'
            ? { key: 'lookup.expired' }
            : { key: 'lookup.registerFailed' }
        );
        setPhase('preview');
        return;
      }

      document.dispatchEvent(
        new CustomEvent('osint-event', {
          detail: { name: 'osint_draft_registered', params: { product_id: data.id, query } },
        })
      );

      // A full navigation, not a client-side switch: the new dossier page has to
      // come from the server so its title, canonical URL and JSON-LD are real.
      window.location.assign(data.path || productPath(data.id, lang));
    } catch {
      setError({ key: 'lookup.registerFailed' });
      setPhase('preview');
    }
  };

  const displayName = draft ? (lang === 'ko' ? draft.nameKo : draft.name) : '';
  const displaySummary = draft ? (lang === 'ko' ? draft.summaryKo : draft.summaryEn) : '';

  return (
    <section
      className="bg-white border border-slate-200 rounded-xl p-6 sm:p-7 text-left space-y-4"
      data-testid="missing-model-lookup"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-blue-50 border border-blue-100 flex items-center justify-center shrink-0">
          <Sparkles size={16} className="text-blue-700" />
        </div>
        <div className="space-y-1 min-w-0">
          <h2 className="text-sm font-bold text-slate-900">{msg(lang, 'lookup.title')}</h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{msg(lang, 'lookup.body')}</p>
          <p className="text-xs text-slate-500 font-mono truncate">
            <span className="text-slate-400">{msg(lang, 'lookup.model')}: </span>
            {query}
          </p>
        </div>
      </div>

      {/* Idle / error: the single call to action */}
      {(phase === 'idle' || phase === 'error') && (
        <div className="space-y-3">
          {phase === 'error' && error && (
            <div className="flex items-start gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5">
              <AlertTriangle size={14} className="text-amber-700 shrink-0 mt-0.5" />
              <span>{msg(lang, error.key)}</span>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={runLookup}
              data-testid="lookup-start-button"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <Search size={13} />
              <span>{msg(lang, 'lookup.cta')}</span>
            </button>
            <button
              type="button"
              onClick={onImportSource}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 text-slate-700 hover:border-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <PlusCircle size={13} />
              <span>{msg(lang, 'lookup.importSource')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Working */}
      {phase === 'loading' && (
        <div className="flex items-center gap-2.5 text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-3">
          <Loader2 size={15} className="animate-spin text-blue-700 shrink-0" />
          <span>{msg(lang, 'lookup.running')}</span>
        </div>
      )}

      {/* No official source confirmed */}
      {phase === 'notfound' && (
        <div className="space-y-3">
          <div className="flex items-start gap-2 text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5">
            <AlertTriangle size={14} className="text-slate-500 shrink-0 mt-0.5" />
            <span>{msg(lang, 'lookup.notFound')}</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={runLookup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 text-slate-700 hover:border-slate-300 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw size={13} />
              <span>{msg(lang, 'lookup.retry')}</span>
            </button>
            <button
              type="button"
              onClick={onImportSource}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
            >
              <PlusCircle size={13} />
              <span>{msg(lang, 'lookup.importSource')}</span>
            </button>
          </div>
        </div>
      )}

      {/* Preview + registration */}
      {draft && (phase === 'preview' || phase === 'registering') && (
        <div className="border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
              <Sparkles size={13} className="text-blue-700" />
              <span>{msg(lang, 'lookup.previewTitle')}</span>
            </div>
            <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-0.5">
              {msg(lang, 'lookup.badge')}
            </span>
          </div>

          <div className="p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row gap-4">
              {draft.imageUrl && (
                <figure className="shrink-0 sm:w-32">
                  <img
                    src={
                      /^https?:\/\//i.test(draft.imageUrl)
                        ? `/api/img?u=${encodeURIComponent(draft.imageUrl)}`
                        : draft.imageUrl
                    }
                    alt={displayName}
                    loading="lazy"
                    className="w-full h-28 object-contain bg-white border border-slate-200 rounded-lg p-1.5"
                  />
                  <figcaption className="mt-1 text-[10px] text-slate-400 leading-tight">
                    {msg(lang, 'lookup.productImage')}
                  </figcaption>
                </figure>
              )}
              <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                <span className="font-semibold text-slate-800">{draft.manufacturer}</span>
                <span aria-hidden="true">·</span>
                <span>{draft.brand}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {draft.modelNumber}
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-slate-600">{CATEGORY_LABELS[draft.category][lang]}</span>
              </div>
              <h3 className="text-base font-bold text-slate-900 leading-snug">{displayName}</h3>
              <p className="text-sm text-slate-700 leading-relaxed">{displaySummary}</p>
              </div>
            </div>

            {draft.specs.length > 0 && (
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-[11px] font-semibold text-slate-600">
                  <span>{msg(lang, 'lookup.specs')}</span>
                  <span className="font-mono tabular-nums">
                    {draft.specs.length} {msg(lang, 'spec.count')}
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {draft.specs.slice(0, MAX_PREVIEW_SPECS).map((spec, idx) => (
                        <tr key={`${spec.labelEn}-${idx}`}>
                          <td className="py-2 px-3.5 font-medium text-slate-700 w-1/2">
                            {lang === 'ko' ? spec.labelKo : spec.labelEn}
                          </td>
                          <td className="py-2 px-3.5 font-mono font-semibold text-slate-900 tabular-nums">
                            {spec.value}
                            {spec.unit ? ` ${spec.unit}` : ''}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {draft.documents.length > 0 && (
              <div className="space-y-1.5" data-testid="lookup-documents">
                <div className="text-[11px] font-semibold text-slate-500">
                  {msg(lang, 'lookup.documents')}
                </div>
                <ul className="space-y-1">
                  {draft.documents.map((doc) => (
                    <li key={doc.url}>
                      <a
                        href={safeExternalHref(doc.url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-start gap-1.5 text-xs text-blue-700 hover:underline break-all"
                      >
                        <FileText size={12} className="shrink-0 mt-0.5" />
                        <span>
                          {doc.title}
                          <span className="text-slate-400">
                            {' '}
                            · {doc.type} · {doc.language}
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-slate-500">
                {msg(lang, 'lookup.sources')}
              </div>
              <ul className="space-y-1">
                {draft.sourceUrls.slice(0, 4).map((url) => (
                  <li key={url}>
                    <a
                      href={safeExternalHref(url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-start gap-1.5 text-xs text-blue-700 hover:underline break-all"
                    >
                      <ExternalLink size={12} className="shrink-0 mt-0.5" />
                      <span>{url}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-start gap-2 text-[11px] text-amber-900 bg-amber-50 border border-amber-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
              <AlertTriangle size={13} className="text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p>{msg(lang, 'lookup.previewNote')}</p>
                <p className="text-amber-800">{msg(lang, 'lookup.statusLine')}</p>
                {draft.caution && <p className="text-amber-800">{draft.caution}</p>}
              </div>
            </div>

            {!registerable && (
              <div className="flex items-start gap-2 text-[11px] text-slate-700 bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 leading-relaxed">
                <AlertTriangle size={13} className="text-slate-500 shrink-0 mt-0.5" />
                <span>{msg(lang, 'lookup.noOfficialSource')}</span>
              </div>
            )}

            {error && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {msg(lang, error.key)}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={registerDraft}
                disabled={phase === 'registering' || !draftToken || !registerable}
                data-testid="lookup-register-button"
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {phase === 'registering' ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <CheckCircle2 size={13} />
                )}
                <span>
                  {phase === 'registering' ? msg(lang, 'lookup.registering') : msg(lang, 'lookup.register')}
                </span>
                {phase !== 'registering' && <ArrowUpRight size={13} />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setDraft(null);
                  setDraftToken(null);
                  setRegisterable(true);
                  setError(null);
                  setPhase('idle');
                }}
                disabled={phase === 'registering'}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 text-slate-700 hover:border-slate-300 disabled:opacity-60 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <span>{msg(lang, 'lookup.discard')}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
