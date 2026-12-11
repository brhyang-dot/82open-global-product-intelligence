/**
 * Recall pages in the browser: the index (`/recall`), one alert
 * (`/recall/:id`) and the brand/model hubs.
 *
 * The server already rendered the same facts into the shell for crawlers; this
 * view is what a reader gets after hydration. Every field comes from
 * `/api/recalls`, which restates the publishing authority's record — the page
 * never invents a remedy or a legal conclusion.
 */
import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ChevronRight,
  ExternalLink,
  FileWarning,
  Search,
  ShieldAlert,
} from 'lucide-react';
import type { UILanguage } from '../types';
import { RECALL_COPY, RECALL_SOURCE_LABEL } from '../data/recallCopy';
import { recallKey } from '../router';

export interface RecallRecordView {
  recallId: string;
  source: string;
  sourceRecordId: string;
  sourceUrl: string;
  sourceLanguage: 'en' | 'ko';
  publishedAt: string;
  jurisdiction: string;
  notifyingCountry?: string;
  countryOfOrigin?: string;
  title: string;
  summary: string;
  product: {
    name: string;
    nameOriginal?: string;
    brand?: string;
    model?: string;
    models?: string[];
    modelFromText?: boolean;
    batch?: string;
    barcode?: string;
    categorySource?: string;
    description?: string;
    units?: string;
    images: Array<{ url: string; caption?: string }>;
    soldAt?: string;
  };
  hazard: { riskTypes: string[]; danger: string; injuries?: string; level?: string };
  measures: Array<{ operator?: string; measure: string; effectiveDate?: string }>;
  consumerAction?: string;
  legalBasis: string[];
  status: 'open' | 'closed';
  match: { key: string; value: string; confidence: number; dossierId: string | null; state: 'matched' | 'probable' | 'unmatched' };
  translations?: Partial<Record<UILanguage, { title: string; summary: string; generatedAt: string }>>;
}

interface RecallViewProps {
  lang: UILanguage;
  recallId: string | null;
  hub: { kind: 'brand' | 'model'; key: string } | null;
  onOpenRecall: (recallId: string) => void;
  onOpenHub: (kind: 'brand' | 'model', key: string) => void;
  onOpenDossier: (productId: string) => void;
  onBack: () => void;
}

const SOURCES = ['eu_safety_gate', 'us_cpsc', 'openfda', 'kr_safetykorea'];

function localized(record: RecallRecordView, lang: UILanguage): { title: string; summary: string; translated: boolean } {
  const stored = record.translations?.[lang];
  if (stored?.title) return { title: stored.title, summary: stored.summary || record.summary, translated: true };
  return { title: record.title, summary: record.summary, translated: false };
}

function MatchBadge({ record, lang }: { record: RecallRecordView; lang: UILanguage }) {
  const copy = RECALL_COPY[lang];
  if (record.match.state === 'matched') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
        <ShieldAlert size={11} /> {copy.conclusionMatched.split('—')[0].trim()}
      </span>
    );
  }
  if (record.match.state === 'probable') {
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
        <AlertTriangle size={11} /> {copy.onProductVerify}
      </span>
    );
  }
  return null;
}

function RecallCard({ record, lang, onOpen }: { record: RecallRecordView; lang: UILanguage; onOpen: () => void }) {
  const text = localized(record, lang);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="w-full text-left bg-white border border-slate-200 rounded-xl p-4 hover:border-blue-300 hover:shadow-sm transition cursor-pointer"
    >
      <div className="flex items-center gap-2 flex-wrap mb-1">
        <span className="text-[11px] font-mono text-slate-500">{record.publishedAt}</span>
        <span className="text-[11px] font-semibold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
          {RECALL_SOURCE_LABEL[record.source] || record.source}
        </span>
        <MatchBadge record={record} lang={lang} />
      </div>
      <p className="text-sm font-semibold text-slate-900 leading-snug">{text.title}</p>
      {record.product.model || record.product.barcode ? (
        <p className="mt-1 text-[11px] font-mono text-slate-500">
          {[record.product.model && `model ${record.product.model}`, record.product.barcode && `GTIN ${record.product.barcode}`]
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : null}
      {record.hazard.riskTypes.length ? (
        <p className="mt-1.5 text-[11px] text-rose-700">{record.hazard.riskTypes.join(' · ')}</p>
      ) : null}
    </button>
  );
}

export default function RecallView({
  lang,
  recallId,
  hub,
  onOpenRecall,
  onOpenHub,
  onOpenDossier,
  onBack,
}: RecallViewProps) {
  const copy = RECALL_COPY[lang];
  const [records, setRecords] = useState< RecallRecordView[] >([]);
  const [detail, setDetail] = useState<RecallRecordView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [source, setSource] = useState('');
  const [related, setRelated] = useState<RecallRecordView[]>([]);

  // Index / hub list
  useEffect(() => {
    if (recallId) return;
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({ limit: '100' });
    if (activeQuery) params.set('q', activeQuery);
    if (source) params.set('source', source);
    if (hub) params.set(hub.kind, hub.key);
    fetch(`/api/recalls?${params.toString()}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as { recalls: RecallRecordView[] };
      })
      .then((body) => setRecords(body.recalls || []))
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [recallId, hub, activeQuery, source]);

  // One record
  useEffect(() => {
    if (!recallId) {
      setDetail(null);
      setRelated([]);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    fetch(`/api/recalls/${encodeURIComponent(recallId)}`, { signal: controller.signal })
      .then(async (res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return (await res.json()) as { recall: RecallRecordView };
      })
      .then((body) => {
        setDetail(body.recall);
        const params = new URLSearchParams({ limit: '12' });
        if (body.recall.product.brand) params.set('brand', body.recall.product.brand);
        else if (body.recall.product.model) params.set('model', body.recall.product.model);
        return fetch(`/api/recalls?${params.toString()}`)
          .then((res) => (res.ok ? res.json() : { recalls: [] }))
          .then((data: { recalls?: RecallRecordView[] }) =>
            setRelated((data.recalls || []).filter((item) => item.recallId !== body.recall.recallId).slice(0, 6))
          );
      })
      .catch((err: Error) => {
        if (err.name !== 'AbortError') setError(err.message);
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [recallId]);

  const heading = useMemo(() => {
    if (hub) return hub.kind === 'brand' ? `${copy.brandHubTitle}: ${hub.key}` : `${copy.modelHubTitle}: ${hub.key}`;
    return copy.indexTitle;
  }, [hub, copy]);

  if (recallId && detail) {
    const text = localized(detail, lang);
    const conclusion =
      detail.match.state === 'matched'
        ? copy.conclusionMatched
        : detail.match.state === 'probable'
        ? copy.conclusionProbable
        : copy.conclusionUnmatched;
    const conclusionTone =
      detail.match.state === 'matched'
        ? 'bg-rose-50 border-rose-200 text-rose-900'
        : detail.match.state === 'probable'
        ? 'bg-amber-50 border-amber-200 text-amber-900'
        : 'bg-slate-50 border-slate-200 text-slate-700';

    const identifiers: Array<[string, string | undefined]> = [
      [copy.brandLabel, detail.product.brand],
      [copy.modelLabel, detail.product.model],
      [copy.barcodeLabel, detail.product.barcode],
      [copy.batchLabel, detail.product.batch],
      [copy.categoryLabel, detail.product.categorySource],
    ];

    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
        >
          <ArrowLeft size={14} /> {copy.indexLink}
        </button>

        <header className="space-y-2">
          <p className="text-[11px] uppercase tracking-wide text-slate-500">{copy.eyebrow}</p>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug">{text.title}</h1>
          <p className="text-[11px] font-mono text-slate-500">
            {copy.publishedLabel}: {detail.publishedAt} · {copy.jurisdictionLabel}: {detail.jurisdiction} ·{' '}
            {RECALL_SOURCE_LABEL[detail.source] || detail.source}
          </p>
        </header>

        <div className={`border rounded-xl p-4 text-sm font-semibold ${conclusionTone}`}>{conclusion}</div>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <p className="text-sm text-slate-700 leading-relaxed">{text.summary}</p>
          <p className="text-[11px] text-amber-700">{text.translated ? copy.translatedNote : copy.originalNote}</p>
          {detail.product.images.length ? (
            <div className="flex gap-2 flex-wrap">
              {detail.product.images
                .filter((image) => image.url.startsWith('https://'))
                .slice(0, 4)
                .map((image) => (
                  <img
                    key={image.url}
                    src={`/api/img?u=${encodeURIComponent(image.url)}`}
                    alt={image.caption || detail.product.name}
                    loading="lazy"
                    className="w-24 h-24 object-cover border border-slate-200 rounded-lg"
                  />
                ))}
            </div>
          ) : null}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">{copy.checkTitle}</h2>
          <table className="text-xs">
            <tbody>
              {identifiers
                .filter(([, value]) => Boolean(value))
                .map(([label, value]) => (
                  <tr key={label}>
                    <th className="text-left font-semibold text-slate-600 pr-4 py-1 whitespace-nowrap">{label}</th>
                    <td className="font-mono text-slate-900 py-1">{value}</td>
                  </tr>
                ))}
            </tbody>
          </table>
          {detail.product.model && (
            <button
              type="button"
              onClick={() => onOpenHub('model', recallKey(detail.product.model as string))}
              className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              {copy.modelHubTitle}: {detail.product.model}
            </button>
          )}
          {detail.product.brand && (
            <button
              type="button"
              onClick={() => onOpenHub('brand', recallKey(detail.product.brand as string))}
              className="ml-3 text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
            >
              {copy.brandHubTitle}: {detail.product.brand}
            </button>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
            <FileWarning size={14} className="text-rose-600" /> {copy.hazardTitle}
          </h2>
          {detail.hazard.riskTypes.length ? (
            <p className="text-[11px] font-semibold text-rose-700">{detail.hazard.riskTypes.join(' · ')}</p>
          ) : null}
          <p className="text-sm text-slate-700 leading-relaxed">{detail.hazard.danger}</p>
          {detail.hazard.injuries ? (
            <p className="text-xs text-slate-600">{detail.hazard.injuries}</p>
          ) : null}
        </section>

        {detail.measures.length ? (
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-bold text-slate-900">{copy.measuresTitle}</h2>
            <ul className="text-sm text-slate-700 space-y-1 list-disc pl-5">
              {detail.measures.map((measure, index) => (
                <li key={`${measure.measure}-${index}`}>
                  {[measure.operator, measure.measure, measure.effectiveDate].filter(Boolean).join(' · ')}
                </li>
              ))}
            </ul>
            {detail.consumerAction ? (
              <p className="text-sm text-slate-700 leading-relaxed">
                <span className="font-semibold">{copy.consumerTitle}: </span>
                {detail.consumerAction}
              </p>
            ) : null}
          </section>
        ) : null}

        {detail.legalBasis.length ? (
          <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-1">
            <h2 className="text-sm font-bold text-slate-900">{copy.standardsTitle}</h2>
            <p className="text-xs font-mono text-slate-700">{detail.legalBasis.join(' · ')}</p>
          </section>
        ) : null}

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
          <h2 className="text-sm font-bold text-slate-900">{copy.sourceTitle}</h2>
          <a
            href={detail.sourceUrl}
            target="_blank"
            rel="nofollow noopener noreferrer"
            className="inline-flex items-center gap-1 text-xs text-blue-700 hover:underline break-all"
          >
            {detail.sourceUrl} <ExternalLink size={12} />
          </a>
          {detail.match.dossierId ? (
            <div>
              <button
                type="button"
                onClick={() => onOpenDossier(detail.match.dossierId as string)}
                className="mt-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                {copy.matchedDossier}
              </button>
            </div>
          ) : null}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900">{copy.faqTitle}</h2>
          {[
            [copy.faqQ1, copy.faqA1],
            [copy.faqQ2, copy.faqA2],
            [copy.faqQ3, copy.faqA3],
          ].map(([question, answer]) => (
            <details key={question} className="text-sm">
              <summary className="font-semibold text-slate-800 cursor-pointer">{question}</summary>
              <p className="mt-1 text-slate-600 leading-relaxed">{answer}</p>
            </details>
          ))}
        </section>

        {related.length ? (
          <section className="space-y-2">
            <h2 className="text-sm font-bold text-slate-900">{copy.relatedTitle}</h2>
            <div className="grid gap-2">
              {related.map((item) => (
                <RecallCard key={item.recallId} record={item} lang={lang} onOpen={() => onOpenRecall(item.recallId)} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 space-y-5">
      <header className="space-y-2">
        <p className="text-[11px] uppercase tracking-wide text-slate-500">{copy.eyebrow}</p>
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">{heading}</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          {hub ? (hub.kind === 'brand' ? copy.brandHubDesc : copy.modelHubDesc) : copy.indexDescription}
        </p>
      </header>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          setActiveQuery(query.trim());
        }}
        className="flex flex-wrap items-center gap-2"
      >
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={lang === 'ko' ? '모델명·바코드·브랜드로 검색' : 'Search model, barcode or brand'}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-blue-400"
          />
        </div>
        <select
          value={source}
          onChange={(event) => setSource(event.target.value)}
          className="py-2 px-3 text-sm border border-slate-200 rounded-lg bg-white"
        >
          <option value="">{lang === 'ko' ? '전체 출처' : 'All sources'}</option>
          {SOURCES.map((id) => (
            <option key={id} value={id}>
              {RECALL_SOURCE_LABEL[id] || id}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="px-4 py-2 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg cursor-pointer"
        >
          {lang === 'ko' ? '검색' : 'Search'}
        </button>
      </form>

      {loading ? (
        <p className="text-sm text-slate-500">{lang === 'ko' ? '불러오는 중…' : 'Loading…'}</p>
      ) : error ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm text-amber-900">
          {lang === 'ko'
            ? '리콜 저장소를 읽을 수 없습니다. 이 배포에서는 리콜 기능이 아직 켜지지 않았을 수 있습니다.'
            : 'The recall store could not be read. The recall feature may not be enabled on this deployment.'}
          <span className="block text-[11px] mt-1 font-mono opacity-70">{error}</span>
        </div>
      ) : records.length === 0 ? (
        <p className="text-sm text-slate-500">{copy.empty}</p>
      ) : (
        <div className="grid gap-2">
          {records.map((record) => (
            <RecallCard key={record.recallId} record={record} lang={lang} onOpen={() => onOpenRecall(record.recallId)} />
          ))}
        </div>
      )}

      <p className="text-[11px] text-slate-500 flex items-center gap-1">
        <ChevronRight size={12} />
        {lang === 'ko'
          ? '리콜 정보는 공표 기관의 원문을 그대로 인용하며, 요약·번역은 82SHOPS가 작성합니다.'
          : 'Recall facts are cited from the publishing authority; summaries and translations are written by 82SHOPS.'}
      </p>
    </div>
  );
}
