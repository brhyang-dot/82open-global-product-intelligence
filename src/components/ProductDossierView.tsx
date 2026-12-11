import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Check,
  Download,
  ExternalLink,
  FileText,
  Flag,
  Globe,
  Link2,
  QrCode,
  Scale,
  Search,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
} from 'lucide-react';
import {
  AiTranslationLanguage,
  CorrectionReport,
  ProductDossier,
  ReportType,
  UILanguage,
} from '../types';
import { CATEGORY_LABELS, STATUS_LABELS, UI_COPY, msg } from '../i18n/translations';
import { AI_TRANSLATION_LANGUAGES, LANGUAGE_META, isAiTranslationLanguage } from '../i18n/languages';
import { safeExternalHref } from '../utils/urlSafety';
import { LICENCE_SCOPE } from '../data/siteConfig';
import { RECALL_COPY, RECALL_SOURCE_LABEL } from '../data/recallCopy';
import { productPath, recallPath, searchPath } from '../router';
import ProductSchematicVisual from './ProductSchematicVisual';
import SummaryListenButton from './SummaryListenButton';
import QrShareModal from './QrShareModal';
import ReportErrorModal from './ReportErrorModal';
import OwnershipClaimModal from './OwnershipClaimModal';

interface ProductDossierViewProps {
  product: ProductDossier;
  allProducts: ProductDossier[];
  reports: CorrectionReport[];
  lang: UILanguage;
  isCompared: boolean;
  isSaved: boolean;
  isSignedIn: boolean;
  userEmail?: string | null;
  onBack: () => void;
  onSelectProduct: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onToggleSave: (product: ProductDossier) => void;
  onSignIn: () => Promise<void>;
  onSubmitReport: (
    product: ProductDossier,
    payload: {
      reportType: ReportType;
      fieldTarget: string;
      description: string;
      suggestedValue: string;
      evidenceUrl: string;
    }
  ) => Promise<void>;
  onSubmitClaim: (
    product: ProductDossier,
    payload: {
      companyName: string;
      officialDomain: string;
      contactEmail: string;
      notes: string;
    }
  ) => Promise<void>;
}

interface QaResponse {
  answer: string;
  citedSources: { sourceLabel: string; fieldOrSection: string; evidenceText: string }[];
  isGroundedInSources: boolean;
  safetyWarning?: string;
}

interface LiveTranslation {
  targetLanguage: string;
  translatedName: string;
  translatedSummary: string;
  translatedSpecLabels: string[];
  safetyNotice: string;
  generatedAt: string;
  source?: 'live' | 'cache';
}

export default function ProductDossierView({
  product,
  allProducts,
  reports,
  lang,
  isCompared,
  isSaved,
  isSignedIn,
  userEmail,
  onBack,
  onSelectProduct,
  onToggleCompare,
  onToggleSave,
  onSignIn,
  onSubmitReport,
  onSubmitClaim,
}: ProductDossierViewProps) {
  const t = UI_COPY[lang];
  const categoryInfo = CATEGORY_LABELS[product.category];
  const statusInfo = STATUS_LABELS[product.infoStatus];

  const [showQrModal, setShowQrModal] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);

  // Helpfulness feedback (Section 10A)
  const [helpfulVote, setHelpfulVote] = useState<'yes' | 'no' | null>(null);

  // Read-aloud (browser speech synthesis) note when the engine refuses
  const [ttsNotice, setTtsNotice] = useState(false);

  // On-Demand Multilingual Translation Preview (Section 6)
  const [previewLang, setPreviewLang] = useState<'default' | AiTranslationLanguage>('default');
  const [liveTranslation, setLiveTranslation] = useState<LiveTranslation | null>(null);
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  // Source-Grounded Q&A State
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [qaResult, setQaResult] = useState<QaResponse | null>(null);
  const [qaError, setQaError] = useState<string | null>(null);

  // Reset transient state when switching products
  useEffect(() => {
    setPreviewLang('default');
    setLiveTranslation(null);
    setTranslateError(null);
    setQuestion('');
    setQaResult(null);
    setQaError(null);
    setHelpfulVote(null);
    setTtsNotice(false);

    document.dispatchEvent(
      new CustomEvent('osint-event', {
        detail: {
          name: 'product_viewed',
          params: {
            product_id: product.id,
            model_number: product.modelNumber,
            manufacturer: product.manufacturer,
            category: product.category,
          },
        },
      })
    );
  }, [product.id, product.modelNumber, product.manufacturer, product.category]);

  const handleRequestTranslation = async (target: AiTranslationLanguage) => {
    setPreviewLang(target);
    if (liveTranslation && liveTranslation.targetLanguage === target) return;

    setTranslating(true);
    setTranslateError(null);
    try {
      // The server resolves the dossier itself and checks its persistent
      // translation cache first, so a repeat visit costs no model call.
      const res = await fetch('/api/products/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ productId: product.id, targetLanguage: target }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Translation request failed.');
      }
      setLiveTranslation(data);
    } catch (err) {
      setTranslateError(msg(lang, 'dossier.translateFailed'));
      console.warn('Translation request failed:', err);
    } finally {
      setTranslating(false);
    }
  };

  // A dossier opened in ja/zh/es/de is shown as an AI translation draft: one
  // translation per product and language, then served from the cache.
  useEffect(() => {
    if (!isAiTranslationLanguage(lang)) {
      setPreviewLang('default');
      setLiveTranslation(null);
      setTranslateError(null);
      return;
    }
    setPreviewLang(lang);
    void handleRequestTranslation(lang);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, product.id]);

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setQaError(null);
    try {
      const res = await fetch('/api/products/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          product,
          question: question.trim(),
          lang: previewLang === 'default' ? lang : previewLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Question failed.');
      }
      setQaResult(data);
      document.dispatchEvent(
        new CustomEvent('osint-event', {
          detail: {
            name: 'ai_qa_asked',
            params: { product_id: product.id, model_number: product.modelNumber },
          },
        })
      );
    } catch (err) {
      setQaError(err instanceof Error ? err.message : 'Failed to reach AI assistant.');
    } finally {
      setAsking(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      schemaVersion: '2.0',
      exportedAt: new Date().toISOString(),
      license: product.licenseNote,
      dossier: product,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `82shops-${product.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeTranslationLang: AiTranslationLanguage | null =
    previewLang !== 'default' ? previewLang : null;
  const activeTranslation =
    activeTranslationLang && liveTranslation && liveTranslation.targetLanguage === activeTranslationLang
      ? liveTranslation
      : null;

  const displayName =
    activeTranslation?.translatedName || (lang === 'ko' ? product.nameKo : product.name);

  const displaySummary =
    activeTranslation?.translatedSummary ||
    (lang === 'ko' ? product.summaryKo : product.summaryEn);

  const specLabel = (spec: { labelEn: string; labelKo: string }, idx: number) =>
    activeTranslation?.translatedSpecLabels?.[idx] ||
    (lang === 'ko' ? spec.labelKo : spec.labelEn);

  // What the read-aloud button speaks: the same name, summary and leading
  // specifications already on screen, in the language the reader chose.
  const listenText = [
    displayName,
    displaySummary,
    ...product.specs
      .slice(0, 4)
      .map((spec, idx) => {
        const label = specLabel(spec, idx);
        return label && spec.value ? `${label} ${spec.value}${spec.unit ? ` ${spec.unit}` : ''}` : '';
      })
      .filter(Boolean),
  ]
    .filter(Boolean)
    .join('. ');

  const productReports = reports.filter((r) => r.productId === product.id);
  // Every recorded relation is reachable: a known dossier links to its own
  // /p/:id page, an unknown identifier links to a catalog search for it.
  const relatedEntries = product.relatedModels.map((key) => {
    const lowered = key.toLowerCase();
    const resolved =
      allProducts.find((p) => p.id === key) ||
      allProducts.find(
        (p) => p.modelNumber.toLowerCase() === lowered || p.gtin === key
      ) ||
      null;
    return { key, product: resolved };
  });

  const statusTextColor =
    statusInfo.tone === 'emerald'
      ? 'text-emerald-700 bg-emerald-50 border-emerald-200'
      : statusInfo.tone === 'sky'
      ? 'text-blue-700 bg-blue-50 border-blue-200'
      : statusInfo.tone === 'amber'
      ? 'text-amber-800 bg-amber-50 border-amber-200'
      : statusInfo.tone === 'rose'
      ? 'text-red-700 bg-red-50 border-red-200'
      : 'text-slate-700 bg-slate-100 border-slate-200';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Breadcrumb & Back */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 font-medium text-slate-700 hover:text-blue-700 transition-colors cursor-pointer"
          >
            <ArrowLeft size={14} />
            <span>{t.navCatalog}</span>
          </button>
          <span aria-hidden="true">/</span>
          <span>{categoryInfo[lang]}</span>
          <span aria-hidden="true">/</span>
          <span className="font-mono text-slate-900 font-medium">{product.modelNumber}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleSave(product)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isSaved
                ? 'bg-blue-50 border-blue-200 text-blue-700'
                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            <Bookmark size={13} fill={isSaved ? 'currentColor' : 'none'} />
            <span>{isSaved ? t.bookmarkedBtn : t.bookmarkBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => onToggleCompare(product.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isCompared
                ? 'bg-slate-900 border-slate-900 text-white'
                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
            }`}
          >
            {isCompared ? <Check size={13} /> : <Scale size={13} />}
            <span>{isCompared ? t.compareAddedBtn : t.compareAddBtn}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowQrModal(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode size={13} />
            <span>{t.qrShareBtn}</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white text-slate-700 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download size={13} />
            <span>{t.exportJsonBtn}</span>
          </button>
        </div>
      </div>

      {/* Main 2-column Asymmetric Layout (70% Body / 30% Provenance & Identity Rail) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Primary Column */}
        <div className="lg:col-span-8 space-y-8">
          {/* Hero Header & Overview */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="grid grid-cols-1 md:grid-cols-12">
              <div className="md:col-span-5 border-b md:border-b-0 md:border-r border-slate-200">
                <ProductSchematicVisual
                  category={product.category}
                  modelNumber={product.modelNumber}
                  manufacturer={product.manufacturer}
                  imageUrl={product.imageUrl}
                  alt={displayName}
                  className="w-full h-56 md:h-full min-h-[220px]"
                />
              </div>

              <div className="md:col-span-7 p-6 space-y-4">
                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
                  <span className="font-semibold text-slate-800">{product.manufacturer}</span>
                  <span aria-hidden="true">·</span>
                  <span>{product.brand}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {product.modelNumber}
                  </span>
                </div>

                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 leading-snug text-balance">
                  {displayName}
                </h1>

                {translating ? (
                  <div className="h-16 bg-slate-100 rounded-lg animate-pulse" />
                ) : (
                  <p className="text-sm text-slate-700 leading-relaxed">{displaySummary}</p>
                )}

                {/* Read the summary aloud in the language on screen */}
                <div className="flex flex-wrap items-center gap-2">
                  <SummaryListenButton
                    lang={lang}
                    text={listenText}
                    onUnsupported={() => setTtsNotice(true)}
                  />
                  {ttsNotice && (
                    <span className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2 py-1">
                      {msg(lang, 'tts.unsupported')}
                    </span>
                  )}
                </div>

                {translateError && (
                  <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                    {translateError}
                  </p>
                )}

                {/* Language Preview Controls (Section 6) */}
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  <span className="text-xs text-slate-500 inline-flex items-center gap-1">
                    <Globe size={13} />
                    <span>{msg(lang, 'dossier.languageDraft')}</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewLang('default')}
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                      previewLang === 'default'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {lang === 'ko' ? '한국어 / EN' : 'EN / KO'}
                  </button>
                  {AI_TRANSLATION_LANGUAGES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => handleRequestTranslation(code)}
                      lang={LANGUAGE_META[code].htmlLang}
                      className={`px-2.5 py-1 rounded-md text-xs font-medium border cursor-pointer transition-colors ${
                        previewLang === code
                          ? 'bg-slate-900 border-slate-900 text-white'
                          : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {LANGUAGE_META[code].native} (AI)
                    </button>
                  ))}
                </div>

                {/* Primary Outbound Link */}
                <div className="pt-2 flex flex-wrap items-center gap-3">
                  <a
                    href={safeExternalHref(product.officialPageUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{t.officialPage}</span>
                    <ExternalLink size={13} />
                  </a>

                  <span className="text-[11px] text-slate-400 leading-relaxed">
                    {/* A verified official photo is not one of this site's own
                        renders, so the in-house disclosure would be untrue. */}
                    {product.imageAttribution
                      ? product.imageAttribution
                      : msg(lang, 'dossier.imageDisclosure')}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* Safety & Translation Notice Banner (Section 6) */}
          {(product.aiTranslationMeta.hasSafetyWarning ||
            product.aiTranslationMeta.reviewStatus === 'unreviewed_ai_draft' ||
            Boolean(activeTranslation)) && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
              <AlertTriangle size={18} className="text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1 text-xs text-amber-900 leading-relaxed">
                <p className="font-semibold">
                  {activeTranslation
                    ? activeTranslation.safetyNotice || t.safetyTranslationWarning
                    : t.safetyTranslationWarning}
                </p>
                <p className="text-amber-800 tabular-nums">
                  {activeTranslation && activeTranslationLang
                    ? `${msg(lang, 'dossier.sourceLine')}: ${product.sourceLanguage.toUpperCase()} · ${msg(
                        lang,
                        'dossier.targetLine'
                      )}: ${activeTranslationLang.toUpperCase()} · ${msg(lang, 'dossier.generatedLine')}: ${
                        activeTranslation?.generatedAt || '—'
                      } · ${msg(lang, 'dossier.reviewLine')}: ${msg(lang, 'dossier.unreviewed')}`
                    : `${msg(lang, 'dossier.sourceLine')}: ${product.sourceLanguage.toUpperCase()} · ${msg(
                        lang,
                        'dossier.targetLine'
                      )}: ${product.aiTranslationMeta.translatedTo.toUpperCase()} · ${msg(
                        lang,
                        'dossier.generatedLine'
                      )}: ${product.aiTranslationMeta.generatedAt} · ${msg(
                        lang,
                        'dossier.reviewLine'
                      )}: ${
                        product.aiTranslationMeta.reviewStatus === 'unreviewed_ai_draft'
                          ? msg(lang, 'dossier.unreviewed')
                          : msg(lang, 'dossier.reviewed')
                      }`}
                </p>
              </div>
            </div>
          )}

          {/* Recall block: joined by the ingest pipeline on GTIN or model+brand.
              A model-only match is shown with the "verify" label, never as a
              confirmed recall. */}
          {product.recalls && product.recalls.length > 0 ? (
            <section className="bg-white border border-rose-200 rounded-xl overflow-hidden">
              <div className="px-6 py-3 border-b border-rose-100 bg-rose-50 flex items-center gap-2">
                <AlertTriangle size={14} className="text-rose-600 shrink-0" />
                <h2 className="text-sm font-bold text-rose-900">
                  {RECALL_COPY[lang].onProductTitle} ({product.recalls.length})
                </h2>
              </div>
              <ul className="divide-y divide-slate-100">
                {product.recalls.slice(0, 8).map((entry) => (
                  <li key={entry.recallId} className="px-6 py-3">
                    <a
                      href={recallPath(entry.recallId, lang)}
                      onClick={(event) => {
                        event.preventDefault();
                        window.location.assign(recallPath(entry.recallId, lang));
                      }}
                      className="text-sm text-slate-800 hover:text-blue-700 leading-snug cursor-pointer"
                    >
                      {entry.headline}
                    </a>
                    <p className="mt-0.5 text-[11px] text-slate-500 font-mono">
                      {entry.publishedAt} · {RECALL_SOURCE_LABEL[entry.source] || entry.source}
                      {entry.matchState === 'probable' ? ` · ${RECALL_COPY[lang].onProductVerify}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {/* Core Specifications Table */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="text-sm font-bold text-slate-900">{t.specsTable}</h2>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {product.specs.length} {msg(lang, 'spec.count')}
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-600 uppercase tracking-wider">
                    <th className="py-2.5 px-6">{msg(lang, 'spec.parameter')}</th>
                    <th className="py-2.5 px-4">{msg(lang, 'spec.value')}</th>
                    <th className="py-2.5 px-4">{msg(lang, 'spec.unit')}</th>
                    <th className="py-2.5 px-6">{msg(lang, 'spec.source')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {product.specs.map((spec, idx) => {
                    const label = specLabel(spec, idx);

                    return (
                      <tr key={`${spec.labelEn}-${idx}`} className="hover:bg-slate-50/70">
                        <td className="py-3 px-6 font-medium text-slate-800">{label}</td>
                        <td className="py-3 px-4 font-mono font-semibold text-slate-900 tabular-nums">
                          {spec.value}
                        </td>
                        <td className="py-3 px-4 font-mono text-xs text-slate-600 tabular-nums">
                          {spec.unit || '—'}
                        </td>
                        <td className="py-3 px-6 text-xs text-slate-500">{spec.sourceRef}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {/* Diagnostic & Error Codes (when applicable) */}
          {product.errorCodes && product.errorCodes.length > 0 && (
            <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-sm font-bold text-slate-900">{t.errorCodesTitle}</h2>
              </div>
              <div className="divide-y divide-slate-100">
                {product.errorCodes.map((ec) => (
                  <div key={ec.code} className="px-6 py-3.5 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-6">
                    <span className="font-mono text-xs font-bold text-red-700 bg-red-50 border border-red-200 px-2.5 py-1 rounded-md self-start sm:self-auto shrink-0 tabular-nums">
                      {ec.code}
                    </span>
                    <p className="text-sm text-slate-700">
                      {lang === 'ko' ? ec.meaningKo : ec.meaningEn}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Official Manuals & Technical Datasheets */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="text-sm font-bold text-slate-900">{t.manualsAndDocs}</h2>
              <span className="text-xs text-slate-500 tabular-nums">{product.documents.length}</span>
            </div>

            {product.documents.length === 0 ? (
              <div className="p-6 text-sm text-slate-500">
                {msg(lang, 'docs.empty')}
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {product.documents.map((docItem, idx) => (
                  <div
                    key={`${docItem.title}-${idx}`}
                    className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/60"
                  >
                    <div className="flex items-start gap-3">
                      <FileText size={18} className="text-slate-500 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-slate-900">{docItem.title}</div>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 tabular-nums">
                          <span>{docItem.type}</span>
                          <span aria-hidden="true">·</span>
                          <span>{docItem.language}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{docItem.version}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-slate-600">{docItem.permissionStatus}</span>
                        </div>
                      </div>
                    </div>

                    <a
                      href={safeExternalHref(docItem.url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        document.dispatchEvent(
                          new CustomEvent('osint-event', {
                            detail: {
                              name: 'manual_link_clicked',
                              params: {
                                product_id: product.id,
                                doc_type: docItem.type,
                              },
                            },
                          })
                        );
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-slate-200 hover:border-blue-700 hover:text-blue-700 rounded-lg text-xs font-semibold text-slate-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
                    >
                      <span>{msg(lang, 'docs.open')}</span>
                      <ExternalLink size={13} />
                    </a>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Source-Grounded AI Technical Q&A */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-slate-900">{t.askAiTitle}</h2>
              <p className="text-xs text-slate-500">{t.askAiDisclaimer}</p>
            </div>

            <form onSubmit={handleAskQuestion} className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder={t.askAiPlaceholder}
                className="flex-1 border border-slate-200 rounded-lg px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-700"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send size={13} />
                <span>{asking ? msg(lang, 'dossier.checkingSources') : t.askAiSubmit}</span>
              </button>
            </form>

            {qaError && (
              <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
                {qaError}
              </div>
            )}

            {qaResult && (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-semibold ${
                      qaResult.isGroundedInSources ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {qaResult.isGroundedInSources
                      ? msg(lang, 'dossier.groundedYes')
                      : msg(lang, 'dossier.groundedNo')}
                  </span>
                </div>

                <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
                  {qaResult.answer}
                </p>

                {qaResult.safetyWarning && (
                  <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                    {qaResult.safetyWarning}
                  </p>
                )}

                {qaResult.citedSources.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-slate-200">
                    <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      {msg(lang, 'dossier.citedEvidence')}
                    </div>
                    <div className="space-y-1.5">
                      {qaResult.citedSources.map((cite, idx) => (
                        <div
                          key={idx}
                          className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 space-y-0.5"
                        >
                          <div className="font-semibold text-slate-800">
                            {cite.sourceLabel} · <span className="font-mono text-slate-600">{cite.fieldOrSection}</span>
                          </div>
                          <div className="text-slate-600">{cite.evidenceText}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          {/* Community Error Reports & Revision Log */}
          <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <h2 className="text-sm font-bold text-slate-900">{t.correctionLogTitle}</h2>
              <button
                type="button"
                onClick={() => setShowReportModal(true)}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
              >
                <Flag size={13} />
                <span>{t.reportErrorBtn}</span>
              </button>
            </div>

            {productReports.length === 0 ? (
              <div className="px-6 py-5 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <span>{msg(lang, 'dossier.noReports')}</span>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-slate-600 font-medium">
                    {msg(lang, 'dossier.helpful')}
                  </span>
                  <button
                    type="button"
                    onClick={() => setHelpfulVote('yes')}
                    aria-label="Helpful"
                    className={`p-1.5 rounded-md border cursor-pointer transition-colors ${
                      helpfulVote === 'yes'
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <ThumbsUp size={13} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setHelpfulVote('no')}
                    aria-label="Not helpful"
                    className={`p-1.5 rounded-md border cursor-pointer transition-colors ${
                      helpfulVote === 'no'
                        ? 'bg-amber-50 border-amber-300 text-amber-700'
                        : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <ThumbsDown size={13} />
                  </button>
                </div>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {productReports.map((rep) => (
                  <div key={rep.id} className="px-6 py-4 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">
                        {rep.fieldTarget} · <span className="text-slate-500 font-normal">{rep.reportType}</span>
                      </span>
                      <span className="font-mono text-slate-500 tabular-nums">
                        {rep.status} · {rep.createdAtText}
                      </span>
                    </div>
                    <p className="text-slate-700 leading-relaxed">{rep.description}</p>
                    {rep.suggestedValue && (
                      <p className="text-blue-700 font-mono">
                        Suggested: {rep.suggestedValue}
                      </p>
                    )}
                    <div className="text-[11px] text-slate-400">
                      Contributed by {rep.reporterName}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Margin Column: Provenance, Verification Status & Product Identity Graph */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Provenance & Trust Status Card */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
            <div className="space-y-2">
              <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                {t.provenanceSection}
              </div>
              <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${statusTextColor}`}>
                <ShieldCheck size={14} />
                <span>{statusInfo[lang]}</span>
              </div>
            </div>

            <dl className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">{msg(lang, 'dossier.primarySource')}</dt>
                <dd className="font-medium text-slate-900 text-right">{product.sourceName}</dd>
              </div>
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">{msg(lang, 'dossier.lastVerified')}</dt>
                <dd className="font-mono text-slate-900 tabular-nums">{product.lastVerifiedDate}</dd>
              </div>
              {product.gtin && (
                <div className="py-2.5 flex justify-between gap-4">
                  <dt className="text-slate-500">GS1 GTIN</dt>
                  <dd className="font-mono text-slate-900 tabular-nums">{product.gtin}</dd>
                </div>
              )}
              <div className="py-2.5 flex justify-between gap-4">
                <dt className="text-slate-500">{msg(lang, 'dossier.contributor')}</dt>
                <dd className="font-medium text-slate-800 text-right">{product.contributorName}</dd>
              </div>
              <div className="py-2.5 space-y-1">
                <dt className="text-slate-500">{msg(lang, 'dossier.licenseScope')}</dt>
                <dd className="text-slate-700 leading-relaxed">{product.licenseNote}</dd>
              </div>
              <div className="py-2.5 space-y-1">
                <dt className="text-slate-500">{msg(lang, 'dossier.openLicence')}</dt>
                <dd className="text-slate-700 leading-relaxed">{LICENCE_SCOPE[lang]}</dd>
              </div>
            </dl>

            <a
              href={`${LANGUAGE_META[lang].prefix}/rights`}
              className="block text-[11px] text-slate-500 hover:text-blue-700 underline"
            >
              {msg(lang, 'dossier.rightsLink')}
            </a>

            {/* Certifications (Strictly shown only when certifying body & certificate # exist) */}
            {product.certifications && product.certifications.length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="text-xs font-semibold text-slate-700">
                  {msg(lang, 'dossier.certifications')}
                </div>
                {product.certifications.map((cert, i) => (
                  <a
                    key={i}
                    href={safeExternalHref(cert.sourceUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs hover:border-blue-700 transition-colors"
                  >
                    <div className="font-semibold text-slate-900">{cert.body}</div>
                    <div className="font-mono text-slate-600">{cert.certificateNumber}</div>
                  </a>
                ))}
              </div>
            )}

            <div className="pt-2 space-y-2">
              <button
                type="button"
                onClick={() => setShowReportModal(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-slate-200 hover:border-slate-300 bg-white text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <Flag size={13} />
                <span>{t.reportErrorBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowClaimModal(true)}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-slate-200 hover:border-blue-700 hover:text-blue-700 bg-white text-slate-700 text-xs font-medium rounded-lg transition-colors cursor-pointer"
              >
                <ShieldCheck size={13} />
                <span>{t.claimOwnershipBtn}</span>
              </button>
            </div>
          </section>

          {/* Product Identity Graph: Alternate Part Numbers & Connected Models */}
          <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-sm font-bold text-slate-900">{t.identityGraph}</h2>

            {product.partNumbers.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-500">
                  {msg(lang, 'dossier.partNumbers')}
                </div>
                <div className="flex flex-wrap gap-x-2 gap-y-1 text-xs font-mono text-slate-800">
                  {product.partNumbers.map((pn, i) => (
                    <span key={pn}>
                      {pn}
                      {i < product.partNumbers.length - 1 ? ' ·' : ''}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 pt-2 border-t border-slate-100">
              <div className="text-xs font-medium text-slate-500">
                {msg(lang, 'dossier.related')}
              </div>

              {relatedEntries.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {msg(lang, 'dossier.noRelated')}
                </p>
              ) : (
                <div className="space-y-2">
                  {relatedEntries.map(({ key, product: rel }) => (
                    <a
                      key={key}
                      href={rel ? productPath(rel.id, lang) : searchPath(key, lang)}
                      onClick={
                        rel
                          ? (event) => {
                              event.preventDefault();
                              onSelectProduct(rel.id);
                            }
                          : undefined
                      }
                      className="w-full text-left p-3 rounded-lg border border-slate-200 hover:border-blue-700 bg-slate-50/70 hover:bg-white transition-colors flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-mono font-semibold text-slate-900 truncate">
                          {rel ? `${rel.brand} · ${rel.modelNumber}` : key}
                        </div>
                        <div className="text-xs text-slate-600 truncate">
                          {rel
                            ? lang === 'ko'
                              ? rel.nameKo
                              : rel.name
                            : lang === 'ko'
                            ? '이 사이트에 아직 도감이 없습니다 · 모델 검색'
                            : 'No dossier yet · search this identifier'}
                        </div>
                      </div>
                      {rel ? (
                        <Link2 size={14} className="text-slate-400 shrink-0" />
                      ) : (
                        <Search size={14} className="text-slate-400 shrink-0" />
                      )}
                    </a>
                  ))}
                </div>
              )}
            </div>
          </section>
        </aside>
      </div>

      {/* Modals */}
      {showQrModal && (
        <QrShareModal product={product} lang={lang} onClose={() => setShowQrModal(false)} />
      )}

      {showReportModal && (
        <ReportErrorModal
          product={product}
          lang={lang}
          isSignedIn={isSignedIn}
          onSignIn={onSignIn}
          onSubmitReport={(payload) => onSubmitReport(product, payload)}
          onClose={() => setShowReportModal(false)}
        />
      )}

      {showClaimModal && (
        <OwnershipClaimModal
          product={product}
          lang={lang}
          isSignedIn={isSignedIn}
          defaultEmail={userEmail}
          onSignIn={onSignIn}
          onSubmitClaim={(payload) => onSubmitClaim(product, payload)}
          onClose={() => setShowClaimModal(false)}
        />
      )}
    </div>
  );
}
