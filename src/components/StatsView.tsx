/**
 * The recall statistics hub `/stats`.
 *
 * The numbers come from `/api/stats`, which counts the same records the alert
 * pages render. The layout is deliberately plain — stacked bars drawn with divs,
 * no chart library — because the page has to work at 390px without sideways
 * scrolling and has to mean the same thing to a reader and to a crawler (the
 * server renders the same figures into the shell).
 */
import { useEffect, useState } from 'react';
import { BarChart3, ExternalLink, Info } from 'lucide-react';
import type { AppView, UILanguage } from '../types';
import { langPrefix } from '../i18n/languages';
import { p1Copy } from '../data/portalP1Copy';
import { labelIn, RECALL_SOURCE_META, type Label } from '../data/recallLabels';
import RecallSectionNav from './RecallSectionNav';

interface StatRow {
  key: string;
  label: Label;
  count: number;
  href?: string;
}

interface TrendRow {
  key: string;
  count: number;
}

interface Agency {
  id: string;
  label: Label;
  count: number;
  url: string;
}

interface RecallStats {
  generatedAt: string;
  total: number;
  sources: StatRow[];
  hazards: StatRow[];
  hazardsUnstated: number;
  categories: StatRow[];
  recallTypes: StatRow[];
  countries: StatRow[];
  countriesUnstated: number;
  origins: StatRow[];
  originsUnstated: number;
  brands: StatRow[];
  brandCount: number;
  months: TrendRow[];
  days: TrendRow[];
  publishedFrom: string;
  publishedTo: string;
  identifiers: { models: number; barcodes: number; brands: number };
  agencies: Agency[];
  matchedDossiers: number;
}

interface StatsViewProps {
  lang: UILanguage;
  onNavigate: (view: AppView) => void;
}

function BarList({
  rows,
  lang,
  linkFor,
}: {
  rows: StatRow[];
  lang: UILanguage;
  linkFor?: (row: StatRow) => string | null;
}) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((row) => row.count), 1);
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => {
        const href = linkFor ? linkFor(row) : null;
        const text = labelIn(row.label, lang);
        const pct = Math.max(3, Math.round((row.count / max) * 100));
        return (
          <li key={row.key} className="flex items-center gap-2 min-w-0">
            <span className="w-[42%] sm:w-[34%] shrink-0 text-[12px] leading-snug text-slate-700 break-words">
              {href ? (
                <a href={href} className="hover:text-blue-700 hover:underline">
                  {text}
                </a>
              ) : (
                text
              )}
            </span>
            <span className="flex-1 min-w-[24px] h-2 rounded bg-slate-100 overflow-hidden" aria-hidden="true">
              <span className="block h-2 rounded bg-blue-700" style={{ width: `${pct}%` }} />
            </span>
            <span className="w-8 shrink-0 text-right text-[12px] tabular-nums text-slate-900">{row.count}</span>
          </li>
        );
      })}
    </ul>
  );
}

function TrendList({ rows, kind }: { rows: TrendRow[]; kind: 'month' | 'day' }) {
  if (!rows.length) return null;
  const max = Math.max(...rows.map((row) => row.count), 1);
  return (
    <ul className="space-y-1">
      {rows.map((row) => (
        <li key={row.key} className="flex items-center gap-2 min-w-0">
          <span className="w-[72px] shrink-0 text-[11px] font-mono text-slate-500">
            {kind === 'month' ? row.key : row.key.slice(5)}
          </span>
          <span className="flex-1 min-w-[24px] h-2 rounded bg-slate-100 overflow-hidden" aria-hidden="true">
            <span
              className={`block h-2 rounded ${row.count ? 'bg-sky-600' : 'bg-transparent'}`}
              style={{ width: `${Math.max(2, Math.round((row.count / max) * 100))}%` }}
            />
          </span>
          <span className="w-8 shrink-0 text-right text-[12px] tabular-nums text-slate-900">{row.count}</span>
        </li>
      ))}
    </ul>
  );
}

function Section({
  title,
  note,
  children,
}: {
  title: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-2.5">
      <h2 className="text-sm font-bold text-slate-900">{title}</h2>
      {note ? <p className="text-[11px] text-slate-500 leading-relaxed">{note}</p> : null}
      {children}
    </section>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl px-3 py-2.5 min-w-0">
      <div className="text-[10px] uppercase tracking-wide text-slate-500 truncate">{label}</div>
      <div className="text-lg sm:text-xl font-bold tabular-nums text-slate-900 break-words">{value}</div>
      {sub ? <div className="text-[10px] text-slate-500 break-words">{sub}</div> : null}
    </div>
  );
}

export default function StatsView({ lang, onNavigate }: StatsViewProps) {
  const copy = p1Copy(lang);
  const [stats, setStats] = useState<RecallStats | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setError(null);
    fetch('/api/stats', { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { message?: string };
          throw new Error(body.message || `HTTP ${res.status}`);
        }
        return (await res.json()) as { stats: RecallStats };
      })
      .then((body) => setStats(body.stats))
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setError(err.message);
      });
    return () => controller.abort();
  }, []);

  const prefix = langPrefix(lang);
  const recallPath = (suffix: string) => `${prefix}${suffix}`;
  const linkTo = (row: StatRow) => (row.href ? `${prefix}${row.href}` : null);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <RecallSectionNav lang={lang} active="stats" onNavigate={onNavigate} />

      <header className="space-y-2">
        <p className="text-[11px] uppercase tracking-wide text-slate-500 flex items-center gap-1.5">
          <BarChart3 size={13} className="text-blue-700" /> {copy.statsEyebrow}
        </p>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{copy.statsTitle}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">{copy.statsIntro}</p>
        {stats ? (
          <p className="text-[11px] font-mono text-slate-500">
            {copy.statsShareLine(stats.total, stats.publishedFrom, stats.publishedTo)} · {copy.statsAsOf}{' '}
            {stats.generatedAt.replace('T', ' ').slice(0, 16)} UTC
          </p>
        ) : null}
      </header>

      {error ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
          {lang === 'ko'
            ? '통계를 계산할 수 없습니다. 리콜 저장소가 이 배포에서 아직 열리지 않았을 수 있습니다.'
            : 'The statistics could not be computed. The recall store may not be available on this deployment.'}
          <span className="block text-[11px] mt-1 font-mono opacity-70">{error}</span>
        </div>
      ) : !stats ? (
        <p className="text-sm text-slate-500">{lang === 'ko' ? '집계하는 중…' : 'Counting…'}</p>
      ) : stats.total === 0 ? (
        <p className="text-sm text-slate-500">{copy.statsEmpty}</p>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <Kpi label={copy.statsTotal} value={String(stats.total)} />
            <Kpi label={copy.statsLatest} value={stats.publishedTo || '—'} />
            <Kpi label={copy.statsRange} value={`${stats.publishedFrom} ~ ${stats.publishedTo}`} />
            <Kpi label={copy.statsModels} value={String(stats.identifiers.models)} />
            <Kpi label={copy.statsBarcodes} value={String(stats.identifiers.barcodes)} />
            <Kpi label={copy.statsMatched} value={String(stats.matchedDossiers)} />
          </div>

          <Section title={copy.statsSources} note={copy.statsSourcesNote}>
            <ul className="space-y-1.5">
              {stats.sources.map((row) => {
                const meta = RECALL_SOURCE_META[row.key];
                const max = Math.max(...stats.sources.map((item) => item.count), 1);
                return (
                  <li key={row.key} className="flex items-center gap-2 min-w-0">
                    <span className="w-[42%] sm:w-[34%] shrink-0 text-[12px] text-slate-700 break-words">
                      {meta && row.count > 0 ? (
                        <a
                          href={meta.url}
                          target="_blank"
                          rel="nofollow noopener noreferrer"
                          className="inline-flex items-start gap-1 hover:text-blue-700 hover:underline"
                        >
                          <span className="break-words">{labelIn(row.label, lang)}</span>
                          <ExternalLink size={10} className="mt-0.5 shrink-0" />
                        </a>
                      ) : (
                        labelIn(row.label, lang)
                      )}
                    </span>
                    <span className="flex-1 min-w-[24px] h-2 rounded bg-slate-100 overflow-hidden" aria-hidden="true">
                      <span
                        className="block h-2 rounded bg-blue-700"
                        style={{ width: `${Math.max(3, Math.round((row.count / max) * 100))}%` }}
                      />
                    </span>
                    <span className="w-8 shrink-0 text-right text-[12px] tabular-nums text-slate-900">{row.count}</span>
                  </li>
                );
              })}
            </ul>
          </Section>

          <Section title={copy.statsHazards} note={copy.statsHazardsNote}>
            <BarList rows={stats.hazards} lang={lang} linkFor={linkTo} />
            {stats.hazardsUnstated ? (
              <p className="text-[11px] text-slate-500 pt-1">{copy.statsHazardsUnstated(stats.hazardsUnstated)}</p>
            ) : null}
          </Section>

          <Section title={copy.statsCategories} note={copy.statsCategoriesNote}>
            <BarList rows={stats.categories} lang={lang} linkFor={linkTo} />
          </Section>

          {stats.recallTypes.length ? (
            <Section title={copy.statsRecallTypes} note={copy.statsRecallTypesNote}>
              <BarList rows={stats.recallTypes} lang={lang} />
            </Section>
          ) : null}

          <Section
            title={copy.statsCountries}
            note={`${copy.statsCountriesNote}${
              stats.countriesUnstated ? ` ${copy.statsOriginsUnstated(stats.countriesUnstated)}` : ''
            }`}
          >
            <BarList rows={stats.countries} lang={lang} />
          </Section>

          <Section title={copy.statsOrigins} note={copy.statsOriginsNote}>
            <BarList rows={stats.origins} lang={lang} />
            {stats.originsUnstated ? (
              <p className="text-[11px] text-slate-500 pt-1">{copy.statsOriginsUnstated(stats.originsUnstated)}</p>
            ) : null}
          </Section>

          <Section title={copy.statsBrands} note={copy.statsBrandsNote(stats.brandCount)}>
            <BarList rows={stats.brands} lang={lang} linkFor={linkTo} />
          </Section>

          <Section title={copy.statsMonths} note={copy.statsMonthsNote}>
            <TrendList rows={stats.months} kind="month" />
          </Section>

          <Section title={copy.statsDays} note={copy.statsDaysNote}>
            <TrendList rows={stats.days} kind="day" />
          </Section>

          <Section title={copy.statsMethodTitle}>
            <ul className="text-[12px] text-slate-600 space-y-1.5 list-disc pl-4 leading-relaxed">
              {copy.statsMethod.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <h3 className="text-[12px] font-semibold text-slate-900 pt-2 flex items-center gap-1">
              <Info size={12} className="text-slate-500" /> {copy.statsLimitsTitle}
            </h3>
            <ul className="text-[12px] text-slate-600 space-y-1.5 list-disc pl-4 leading-relaxed">
              {copy.statsLimits.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </Section>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <a
              href={recallPath('/check')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-700 text-white font-semibold hover:bg-blue-800"
            >
              {copy.statsGoCheck}
            </a>
            <a
              href={recallPath('/recall')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white text-slate-700 font-semibold hover:border-slate-300"
            >
              {copy.statsGoRecall}
            </a>
          </div>
        </>
      )}
    </div>
  );
}
