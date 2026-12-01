import { ExternalLink, FileCode2, ShieldCheck } from 'lucide-react';
import {
  CorrectionReport,
  InformationStatus,
  ProductCategory,
  ProductDossier,
  UILanguage,
} from '../types';
import { CATEGORY_DESCRIPTIONS, CATEGORY_LABELS, STATUS_LABELS, msg } from '../i18n/translations';

interface MethodologyViewProps {
  products: ProductDossier[];
  reports: CorrectionReport[];
  lang: UILanguage;
}

export default function MethodologyView({
  products,
  reports,
  lang,
}: MethodologyViewProps) {
  const categories = Object.keys(CATEGORY_LABELS) as ProductCategory[];
  const statuses = Object.keys(STATUS_LABELS) as InformationStatus[];

  const totalDocs = products.reduce((sum, p) => sum + p.documents.length, 0);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-12">
      {/* Editorial Charter Header */}
      <section className="space-y-4 border-b border-slate-200 pb-8">
        <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
          {msg(lang, 'method.eyebrow')}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance max-w-3xl">
          {msg(lang, 'method.title')}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-prose">
          {msg(lang, 'method.intro')}
        </p>
      </section>

      {/* Real-Time Pilot Coverage (Strictly computed from real records) */}
      <section className="space-y-4">
        <h2 className="text-base font-bold text-slate-900">
          {msg(lang, 'method.pilot')}
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-500">{msg(lang, 'method.statDossiers')}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">{products.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-500">{msg(lang, 'method.statDocs')}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">{totalDocs}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-500">{msg(lang, 'method.statDomains')}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">{categories.length}</div>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-1">
            <div className="text-xs text-slate-500">{msg(lang, 'method.statReports')}</div>
            <div className="text-2xl font-bold font-mono tabular-nums text-slate-900">{reports.length}</div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {categories.map((cat) => {
            const count = products.filter((p) => p.category === cat).length;
            return (
              <div key={cat} className="px-5 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{CATEGORY_LABELS[cat][lang]}</div>
                  <div className="text-xs text-slate-500">
                    {CATEGORY_DESCRIPTIONS[cat][lang]}
                  </div>
                </div>
                <span className="font-mono text-sm font-semibold tabular-nums text-slate-800 shrink-0">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5 Information Status Definitions (Section 5) */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-bold text-slate-900">
            {msg(lang, 'method.rubric')}
          </h2>
          <p className="text-xs text-slate-600">
            {msg(lang, 'method.rubricNote')}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {statuses.map((st) => {
            const count = products.filter((p) => p.infoStatus === st).length;
            return (
              <div key={st} className="px-5 py-3.5 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck size={15} className="text-slate-500 shrink-0" />
                  <span className="font-semibold text-slate-900">{STATUS_LABELS[st][lang]}</span>
                  <span className="font-mono text-slate-400">({st})</span>
                </div>
                <span className="font-mono tabular-nums text-slate-700">{count}</span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Copyright, Non-Commercial Neutrality & Open API (Sections 9, 13, 14) */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            {msg(lang, 'method.copyright')}
          </h3>
          <ul className="space-y-2 text-xs text-slate-600 leading-relaxed list-disc pl-4">
            <li>
              {msg(lang, 'method.copyright1')}
            </li>
            <li>
              {msg(lang, 'method.copyright2')}
            </li>
            <li>
              {msg(lang, 'method.copyright3')}
            </li>
            <li>
              {msg(lang, 'method.copyright4')}
              <a
                href="mailto:sockopower@gmail.com"
                className="font-mono font-medium text-blue-700 hover:underline"
              >
                sockopower@gmail.com
              </a>
            </li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            {msg(lang, 'method.neutrality')}
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            {msg(lang, 'method.neutralityBody')}
          </p>
          <a
            href="/api/products/schema"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-blue-700 hover:underline pt-1"
          >
            <FileCode2 size={14} />
            <span>GET /api/products/schema</span>
            <ExternalLink size={12} />
          </a>
        </div>
      </section>
    </div>
  );
}
