import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileUp,
  Globe,
  Link2,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  InformationStatus,
  ProductCategory,
  ProductDossier,
  ProductSpec,
  UILanguage,
} from '../types';
import { CATEGORY_LABELS } from '../i18n/translations';
import { productShareUrl } from '../router';

interface SourceImportViewProps {
  lang: UILanguage;
  isSignedIn: boolean;
  onSignIn: () => Promise<void>;
  onPublishProduct: (dossier: Omit<ProductDossier, 'contributorId' | 'contributorName'>) => Promise<void>;
  onOpenProduct: (id: string) => void;
  onCancel: () => void;
}

export default function SourceImportView({
  lang,
  isSignedIn,
  onSignIn,
  onPublishProduct,
  onOpenProduct,
  onCancel,
}: SourceImportViewProps) {
  // Step 1: Source Input
  const [sourceUrl, setSourceUrl] = useState('');
  const [rawText, setRawText] = useState('');
  const [pdfName, setPdfName] = useState<string | null>(null);
  const [pdfBase64, setPdfBase64] = useState<string | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [extractError, setExtractError] = useState<string | null>(null);

  // Step 2: Editable Bilingual Draft
  const [hasDraft, setHasDraft] = useState(false);
  const [name, setName] = useState('');
  const [nameKo, setNameKo] = useState('');
  const [manufacturer, setManufacturer] = useState('');
  const [brand, setBrand] = useState('');
  const [modelNumber, setModelNumber] = useState('');
  const [gtin, setGtin] = useState('');
  const [category, setCategory] = useState<ProductCategory>('industrial_components');
  const [sourceLanguage, setSourceLanguage] = useState<'en' | 'ko' | 'ja' | 'de' | 'zh'>('en');
  const [summaryEn, setSummaryEn] = useState('');
  const [summaryKo, setSummaryKo] = useState('');
  const [specs, setSpecs] = useState<ProductSpec[]>([]);
  const [docUrl, setDocUrl] = useState('');
  const [docTitle, setDocTitle] = useState('');
  const [infoStatus, setInfoStatus] = useState<InformationStatus>('public_source');
  const [licenseNote, setLicenseNote] = useState(
    'Bibliographic metadata & official outbound link only; copyright retained by manufacturer.'
  );
  const [hasSafetyWarning, setHasSafetyWarning] = useState(true);
  const [extractionCaution, setExtractionCaution] = useState<string | null>(null);

  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publishedId, setPublishedId] = useState<string | null>(null);
  const [publishedQr, setPublishedQr] = useState<string>('');
  const [linkCopied, setLinkCopied] = useState(false);

  const publishedUrl = publishedId ? productShareUrl(publishedId, lang) : '';

  useEffect(() => {
    if (!publishedUrl) return;
    let active = true;
    QRCode.toDataURL(publishedUrl, {
      width: 260,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setPublishedQr(url);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [publishedUrl]);

  const copyPublishedLink = async () => {
    try {
      await navigator.clipboard.writeText(publishedUrl);
      setLinkCopied(true);
      window.setTimeout(() => setLinkCopied(false), 2000);
    } catch {
      // clipboard may be blocked; the field is still selectable
    }
  };

  const handlePdfUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setExtractError(
        lang === 'ko'
          ? 'PDF 파일 크기는 4MB 이하만 지원됩니다.'
          : 'PDF upload limit is 4 MB.'
      );
      return;
    }
    setExtractError(null);
    setPdfName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      setPdfBase64(base64);
    };
    reader.readAsDataURL(file);
  };

  const handleExtract = async (e: React.FormEvent) => {
    e.preventDefault();
    setExtractError(null);
    if (!sourceUrl.trim() && !rawText.trim() && !pdfBase64) {
      setExtractError(
        lang === 'ko'
          ? '공식 제품 페이지 URL, 사양 텍스트 또는 PDF 파일 중 하나를 입력해 주세요.'
          : 'Provide an official product URL, specification text, or a PDF datasheet.'
      );
      return;
    }

    setExtracting(true);
    try {
      const res = await fetch('/api/products/extract', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          url: sourceUrl.trim() || undefined,
          rawText: rawText.trim() || undefined,
          pdfBase64: pdfBase64 || undefined,
          pdfMimeType: pdfBase64 ? 'application/pdf' : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'AI extraction failed.');
      }

      const d = data.draft;
      setName(d.name || '');
      setNameKo(d.nameKo || d.name || '');
      setManufacturer(d.manufacturer || '');
      setBrand(d.brand || d.manufacturer || '');
      setModelNumber(d.modelNumber || '');
      setGtin(d.gtin || '');
      if (
        d.category === 'industrial_components' ||
        d.category === 'electronics_instruments' ||
        d.category === 'tools_maintenance' ||
        d.category === 'repair_parts'
      ) {
        setCategory(d.category);
      }
      if (['en', 'ko', 'ja', 'de', 'zh'].includes(d.sourceLanguage)) {
        setSourceLanguage(d.sourceLanguage);
      }
      setSummaryEn(d.summaryEn || '');
      setSummaryKo(d.summaryKo || '');
      setSpecs(Array.isArray(d.specs) ? d.specs.slice(0, 15) : []);
      if (Array.isArray(d.documents) && d.documents.length > 0) {
        setDocTitle(d.documents[0].title || '');
        setDocUrl(d.documents[0].url || sourceUrl.trim());
      } else {
        setDocTitle(d.modelNumber ? `${d.modelNumber} Official Source` : '');
        setDocUrl(sourceUrl.trim());
      }
      setHasSafetyWarning(Boolean(d.hasSafetyWarning));
      setExtractionCaution(d.extractionCaution || null);
      setHasDraft(true);
    } catch (err) {
      setExtractError(err instanceof Error ? err.message : 'Extraction failed.');
    } finally {
      setExtracting(false);
    }
  };

  const handleLoadSample = () => {
    setSourceUrl('https://www.fluke.com/en-us/product/electrical-testing/digital-multimeters/fluke-117');
    setRawText(
      `Fluke 117 Electrician's True-RMS Multimeter
Model: 117 (FLUKE-117)
VoltAlert non-contact voltage detection, AutoVolt automatic AC/DC voltage selection, LowZ input impedance to prevent ghost voltage.
Max Voltage AC/DC: 600 V
Safety Rating: CAT III 600 V (IEC 61010-1)
Max Current: 10 A (20 A overload 30s)
Resistance: 40 MOhm, Capacitance: 1 nF to 9999 uF
Battery: 9V Alkaline, approx. 400 hours`
    );
    setExtractError(null);
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishError(null);

    if (!name.trim() || !nameKo.trim() || !manufacturer.trim() || !modelNumber.trim()) {
      setPublishError(
        lang === 'ko'
          ? '제품명(영문·한글), 제조사, 모델번호는 필수입니다.'
          : 'Product name (EN & KO), manufacturer, and model number are required.'
      );
      return;
    }

    const cleanSlug = `${brand || manufacturer}-${modelNumber}`
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 100);

    const safeId = `${cleanSlug || 'product'}-${Date.now().toString(36)}`;
    const today = new Date().toISOString().split('T')[0];

    const finalOfficialUrl =
      sourceUrl.trim() && /^https?:\/\//i.test(sourceUrl.trim())
        ? sourceUrl.trim().slice(0, 500)
        : 'https://portal.82shops.com/';

    const finalDocs =
      docUrl.trim() && /^https?:\/\//i.test(docUrl.trim())
        ? [
            {
              title: (docTitle.trim() || `${modelNumber} Reference Document`).slice(0, 180),
              type: 'Datasheet' as const,
              language: sourceLanguage.toUpperCase(),
              url: docUrl.trim().slice(0, 500),
              version: 'Submitted',
              permissionStatus: 'Link & Metadata Only' as const,
            },
          ]
        : [];

    setPublishing(true);
    try {
      await onPublishProduct({
        id: safeId,
        name: name.trim().slice(0, 200),
        nameKo: nameKo.trim().slice(0, 200),
        manufacturer: manufacturer.trim().slice(0, 140),
        brand: (brand.trim() || manufacturer.trim()).slice(0, 140),
        modelNumber: modelNumber.trim().slice(0, 100),
        gtin: gtin.trim().slice(0, 32) || undefined,
        partNumbers: [modelNumber.trim().slice(0, 100)],
        category,
        summaryEn: summaryEn.trim().slice(0, 2800),
        summaryKo: summaryKo.trim().slice(0, 2800),
        sourceLanguage,
        specs: specs.slice(0, 20),
        officialPageUrl: finalOfficialUrl,
        documents: finalDocs,
        sourceName: (() => {
          try {
            return new URL(finalOfficialUrl).hostname;
          } catch {
            return manufacturer.trim().slice(0, 140);
          }
        })(),
        sourceUrl: finalOfficialUrl,
        licenseNote: licenseNote.trim().slice(0, 300),
        lastVerifiedDate: today,
        infoStatus: infoStatus === 'manufacturer_provided' || infoStatus === 'official_verified'
          ? 'public_source'
          : infoStatus,
        aiTranslationMeta: {
          translatedTo: sourceLanguage === 'ko' ? 'en' : 'ko',
          generatedAt: today,
          reviewStatus: 'unreviewed_ai_draft',
          hasSafetyWarning,
        },
        relatedModels: [],
      });

      setPublishedId(safeId);

      document.dispatchEvent(
        new CustomEvent('osint-event', {
          detail: {
            name: 'knowledge_submitted',
            params: { model_number: modelNumber.trim(), category },
          },
        })
      );
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Failed to publish dossier.');
    } finally {
      setPublishing(false);
    }
  };


  if (publishedId) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-emerald-700 text-xs font-semibold">
              <CheckCircle2 size={15} />
              {lang === 'ko' ? '도감이 등록되었습니다' : 'Dossier published'}
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              {lang === 'ko' ? '이제 고유 실경로와 QR로 공유할 수 있습니다' : 'It now has its own path and QR code'}
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              {lang === 'ko'
                ? '검색엔진에는 이 실경로가 색인되고, 인쇄물·포장·현장 장비 라벨에 QR을 붙이면 바로 이 도감으로 연결됩니다. 로그인 없이 누구나 무료로 열람합니다.'
                : 'Search engines index this path, and the QR can be printed on packaging, manuals or equipment labels to open this dossier. Free to read without an account.'}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={publishedUrl}
              className="flex-1 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 outline-none"
            />
            <button
              type="button"
              onClick={copyPublishedLink}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              {linkCopied ? <CheckCircle2 size={14} /> : <Copy size={14} />}
              <span>{linkCopied ? (lang === 'ko' ? '복사됨' : 'Copied') : lang === 'ko' ? '복사' : 'Copy'}</span>
            </button>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 bg-slate-50 border border-slate-200 rounded-xl p-5">
            {publishedQr ? (
              <img
                src={publishedQr}
                alt={`QR code for ${publishedId}`}
                className="w-40 h-40 rounded-lg bg-white p-2 border border-slate-200"
              />
            ) : (
              <div className="w-40 h-40 rounded-lg bg-white border border-slate-200 animate-pulse" />
            )}
            <p className="text-xs text-slate-600 leading-relaxed">
              {lang === 'ko'
                ? 'QR에는 이 도감의 실경로만 담깁니다. 도감 페이지에서 PNG·SVG로 다시 내려받아 인쇄용으로 사용할 수 있습니다.'
                : 'The QR contains only this dossier path. You can download PNG/SVG again from the dossier page for print.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onOpenProduct(publishedId)}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg cursor-pointer"
            >
              <ExternalLink size={14} />
              {lang === 'ko' ? '도감 열기' : 'Open dossier'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPublishedId(null);
                setPublishedQr('');
                setHasDraft(false);
              }}
              className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg cursor-pointer"
            >
              {lang === 'ko' ? '다른 자료 제출' : 'Submit another source'}
            </button>
            <button
              type="button"
              onClick={onCancel}
              className="px-3 py-2 text-slate-600 hover:text-slate-900 text-xs font-medium cursor-pointer"
            >
              {lang === 'ko' ? '제품 도감으로' : 'Back to catalog'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      {/* Header Proposition (Section 3.3) */}
      <div className="space-y-3 border-b border-slate-200 pb-6">
        <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
          {lang === 'ko' ? '정보 가져오기 · 비용 없는 공익 참여' : 'Import Knowledge · Free Public Access'}
        </div>
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 text-balance">
          {lang === 'ko'
            ? '기존 제품 페이지나 PDF 사양서로 다국어 도감 초안을 만드세요'
            : 'Preview any existing product page or PDF datasheet in multiple languages'}
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-2xl">
          {lang === 'ko'
            ? '복잡한 기업 회원가입이나 수작업 입력이 필요하지 않습니다. 공개된 공식 URL 또는 사양 문서를 넣으면 AI가 모델명·규격·단위를 추출하고, 출처와 저작권 범위를 함께 기록합니다.'
            : 'No paid registration or long manual forms. Submit a public product URL or datasheet PDF—AI structures model identifiers, specs with units, and multilingual drafts while preserving source attribution.'}
        </p>
      </div>

      {/* Step 1: URL / Text / PDF Input */}
      <form onSubmit={handleExtract} className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="text-sm font-bold text-slate-900">
            {lang === 'ko' ? '01. 원문 자료 입력 (URL · 텍스트 · PDF)' : '01. Provide Official Source (URL, Text, or PDF)'}
          </h2>
          <button
            type="button"
            onClick={handleLoadSample}
            className="text-xs font-medium text-blue-700 hover:underline cursor-pointer"
          >
            {lang === 'ko' ? '예시 사양 불러오기 (Fluke 117)' : 'Load Sample (Fluke 117)'}
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-slate-700">
            {lang === 'ko' ? '공식 제품 페이지 또는 매뉴얼 URL' : 'Official Product Page or Manual URL'}
          </label>
          <div className="flex items-center gap-2 border border-slate-200 rounded-lg px-3 py-2 focus-within:border-blue-700">
            <Link2 size={15} className="text-slate-400 shrink-0" />
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://manufacturer.com/products/model-123"
              className="w-full text-sm font-mono text-slate-900 outline-none bg-transparent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'ko' ? '사양 텍스트 붙여넣기 (선택)' : 'Paste Spec Text (Optional)'}
            </label>
            <textarea
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              rows={4}
              placeholder={
                lang === 'ko'
                  ? '제조사 사이트에서 복사한 사양표나 설명을 붙여넣으면 정확도가 높아집니다.'
                  : 'Paste technical specifications or product overview text...'
              }
              className="w-full border border-slate-200 rounded-lg p-3 text-xs text-slate-900 outline-none focus:border-blue-700 resize-none"
            />
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'ko' ? 'PDF 사양서·매뉴얼 첨부 (4MB 이하, 선택)' : 'Attach PDF Datasheet (<= 4 MB, Optional)'}
            </label>
            <label className="h-[106px] border border-dashed border-slate-300 hover:border-blue-700 rounded-lg flex flex-col items-center justify-center gap-1.5 cursor-pointer bg-slate-50/60 transition-colors px-4 text-center">
              <FileUp size={18} className="text-slate-500" />
              <span className="text-xs font-medium text-slate-700 truncate max-w-full">
                {pdfName || (lang === 'ko' ? 'PDF 파일 선택하기' : 'Choose PDF document')}
              </span>
              <span className="text-[11px] text-slate-500">
                {lang === 'ko' ? '메타데이터·사양 추출용 (원문 무단 재배포 안 함)' : 'Used strictly for metadata & spec extraction'}
              </span>
              <input type="file" accept="application/pdf" onChange={handlePdfUpload} className="hidden" />
            </label>
          </div>
        </div>

        {extractError && (
          <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
            {extractError}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setHasDraft(true)}
            className="text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
          >
            {lang === 'ko' ? 'AI 추출 없이 직접 입력하기' : 'Enter fields manually without AI'}
          </button>

          <button
            type="submit"
            disabled={extracting}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Sparkles size={14} />
            <span>
              {extracting
                ? lang === 'ko'
                  ? 'AI가 사양과 다국어 초안을 추출 중...'
                  : 'Extracting specs & multilingual draft...'
                : lang === 'ko'
                ? 'AI 다국어 초안 추출'
                : 'Extract Multilingual Draft'}
            </span>
          </button>
        </div>
      </form>

      {/* Step 2: Review & Publish */}
      {hasDraft && (
        <form onSubmit={handlePublish} className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
          <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                {lang === 'ko' ? '02. 추출 결과 검토 및 출처·권한 확인' : '02. Review Draft, Provenance & License Scope'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'ko'
                  ? 'AI가 만든 초안의 수치와 단위가 원문과 일치하는지 확인한 뒤 공개 저장소에 게시하세요.'
                  : 'Verify model numbers, units, and copyright scope before publishing to the open catalog.'}
              </p>
            </div>
            <Globe size={18} className="text-blue-700 shrink-0" />
          </div>

          {extractionCaution && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle size={15} className="shrink-0 mt-0.5 text-amber-700" />
              <span>{extractionCaution}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '제품명 (English)' : 'Product Name (English)'}
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '제품명 (한국어)' : 'Product Name (Korean)'}
              </label>
              <input
                type="text"
                value={nameKo}
                onChange={(e) => setNameKo(e.target.value)}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '제조사' : 'Manufacturer'}
              </label>
              <input
                type="text"
                value={manufacturer}
                onChange={(e) => setManufacturer(e.target.value)}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '모델번호 (필수 식별자)' : 'Model Number'}
              </label>
              <input
                type="text"
                value={modelNumber}
                onChange={(e) => setModelNumber(e.target.value)}
                required
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono text-slate-900 outline-none focus:border-blue-700"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '분야 카테고리' : 'Pilot Domain'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white outline-none focus:border-blue-700"
              >
                {(Object.keys(CATEGORY_LABELS) as ProductCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat][lang]}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '정보 상태 구분' : 'Information Status'}
              </label>
              <select
                value={infoStatus}
                onChange={(e) => setInfoStatus(e.target.value as InformationStatus)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white outline-none focus:border-blue-700"
              >
                <option value="public_source">{lang === 'ko' ? '공개 출처 (Public Source)' : 'Public Source'}</option>
                <option value="community_reported">{lang === 'ko' ? '사용자 제보 (Community)' : 'Community Contributed'}</option>
                <option value="unverified">{lang === 'ko' ? '미확인 초안 (Unverified)' : 'Unverified Draft'}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '제품 요약 (한국어)' : 'Summary (Korean)'}
              </label>
              <textarea
                value={summaryKo}
                onChange={(e) => setSummaryKo(e.target.value)}
                rows={3}
                className="w-full border border-slate-200 rounded-lg p-3 text-xs text-slate-900 outline-none focus:border-blue-700 resize-none"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '제품 요약 (English)' : 'Summary (English)'}
              </label>
              <textarea
                value={summaryEn}
                onChange={(e) => setSummaryEn(e.target.value)}
                rows={3}
                className="w-full border border-slate-200 rounded-lg p-3 text-xs text-slate-900 outline-none focus:border-blue-700 resize-none"
              />
            </div>
          </div>

          {/* Extracted Specifications Editor */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '추출된 기술 사양 목록' : 'Extracted Technical Specifications'}
              </span>
              <button
                type="button"
                onClick={() =>
                  setSpecs((prev) => [
                    ...prev,
                    { labelEn: 'Parameter', labelKo: '사양 항목', value: '', unit: '', sourceRef: 'Submitted source' },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:underline cursor-pointer"
              >
                <Plus size={13} />
                <span>{lang === 'ko' ? '항목 추가' : 'Add Spec'}</span>
              </button>
            </div>

            {specs.length === 0 ? (
              <p className="text-xs text-slate-500">
                {lang === 'ko' ? '추출된 사양 항목이 없습니다. 필요시 직접 추가해 주세요.' : 'No specs listed yet.'}
              </p>
            ) : (
              <div className="space-y-2">
                {specs.map((spec, idx) => (
                  <div key={idx} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={spec.labelKo}
                      onChange={(e) => {
                        const next = [...specs];
                        next[idx] = { ...next[idx], labelKo: e.target.value };
                        setSpecs(next);
                      }}
                      placeholder="항목명"
                      className="col-span-4 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      value={spec.value}
                      onChange={(e) => {
                        const next = [...specs];
                        next[idx] = { ...next[idx], value: e.target.value };
                        setSpecs(next);
                      }}
                      placeholder="값"
                      className="col-span-3 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-mono"
                    />
                    <input
                      type="text"
                      value={spec.unit || ''}
                      onChange={(e) => {
                        const next = [...specs];
                        next[idx] = { ...next[idx], unit: e.target.value };
                        setSpecs(next);
                      }}
                      placeholder="단위"
                      className="col-span-4 border border-slate-200 rounded-md px-2.5 py-1.5 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={() => setSpecs((prev) => prev.filter((_, i) => i !== idx))}
                      aria-label="Remove spec"
                      className="col-span-1 flex justify-center text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* License & Permission Classification */}
          <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                {lang === 'ko' ? '저작권 및 이용허락 범위 (필수 확인)' : 'Copyright & Redistribution Scope'}
              </label>
              <input
                type="text"
                value={licenseNote}
                onChange={(e) => setLicenseNote(e.target.value)}
                className="w-full border border-slate-200 rounded-lg px-3 py-2 text-xs bg-white text-slate-800 outline-none focus:border-blue-700"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={hasSafetyWarning}
                onChange={(e) => setHasSafetyWarning(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>
                {lang === 'ko'
                  ? '전기·기계·안전 관련 정격이 포함되어 원문 대조 경고 문구를 표시합니다'
                  : 'Contains electrical/mechanical/safety limits (display unreviewed draft warning)'}
              </span>
            </label>
          </div>

          {publishError && (
            <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3.5 py-2.5">
              {publishError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={onCancel}
              className="px-4 py-2 border border-slate-200 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 cursor-pointer"
            >
              {lang === 'ko' ? '목록으로 돌아가기' : 'Back to Catalog'}
            </button>

            {!isSignedIn ? (
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <CheckCircle2 size={14} />
                <span>
                  {lang === 'ko'
                    ? 'Google 로그인 후 공개 도감에 게시'
                    : 'Sign in with Google to Publish'}
                </span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={publishing}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
              >
                <CheckCircle2 size={14} />
                <span>
                  {publishing
                    ? lang === 'ko'
                      ? '게시 중...'
                      : 'Publishing...'
                    : lang === 'ko'
                    ? '공개 제품 도감에 게시'
                    : 'Publish Dossier'}
                </span>
              </button>
            )}
          </div>
        </form>
      )}
    </div>
  );
}
