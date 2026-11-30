import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download, X } from 'lucide-react';
import { ProductDossier, UILanguage } from '../types';
import { productShareUrl } from '../router';
import { LICENCE_NAME, SITE_ORIGIN } from '../data/siteConfig';

interface QrShareModalProps {
  product: ProductDossier;
  lang: UILanguage;
  onClose: () => void;
}

export default function QrShareModal({ product, lang, onClose }: QrShareModalProps) {
  const [shareLang, setShareLang] = useState<'ko' | 'en'>(lang);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [qrSvg, setQrSvg] = useState<string>('');
  const [copied, setCopied] = useState(false);

  // Always the canonical public dossier path on the public domain — never the
  // run.app preview host people may be looking at right now.
  const shareUrl = productShareUrl(product.id, shareLang);
  const gs1Link = product.gtin ? `https://id.gs1.org/01/${product.gtin}` : null;

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(shareUrl, {
      width: 280,
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }).then((url) => {
      if (active) setQrDataUrl(url);
    });

    QRCode.toString(shareUrl, {
      type: 'svg',
      margin: 2,
      color: { dark: '#0F172A', light: '#FFFFFF' },
    }).then((svg) => {
      if (active) setQrSvg(svg);
    });

    document.dispatchEvent(
      new CustomEvent('osint-event', {
        detail: {
          name: 'qr_generated',
          params: { product_id: product.id, model_number: product.modelNumber, lang: shareLang },
        },
      })
    );

    return () => {
      active = false;
    };
  }, [shareUrl, product.id, product.modelNumber, shareLang]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const safeFileStem = product.modelNumber.toLowerCase().replace(/[^a-z0-9._-]+/g, '-');

  const handleDownloadSvg = () => {
    if (!qrSvg) return;
    const blob = new Blob([qrSvg], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `82shops-${safeFileStem}-${shareLang}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadPng = () => {
    if (!qrDataUrl) return;
    const a = document.createElement('a');
    a.href = qrDataUrl;
    a.download = `82shops-${safeFileStem}-${shareLang}.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-[1px] flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-5 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {lang === 'ko' ? '공유 링크 & QR 코드 생성' : 'Share Link & Printable QR Code'}
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              {product.manufacturer} · <span className="font-mono">{product.modelNumber}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Language-preserving link selector */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-medium text-slate-700">
            {lang === 'ko' ? '도착 페이지 언어 설정' : 'Target Language'}
          </span>
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setShareLang('ko')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                shareLang === 'ko' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              한국어 (KO)
            </button>
            <button
              type="button"
              onClick={() => setShareLang('en')}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                shareLang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              English (EN)
            </button>
          </div>
        </div>

        {/* QR Code Preview */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col items-center gap-3">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QR Code for ${product.modelNumber}`}
              className="w-44 h-44 rounded-lg border border-slate-200 bg-white p-2"
            />
          ) : (
            <div className="w-44 h-44 bg-white border border-slate-200 rounded-lg animate-pulse" />
          )}
          <p className="text-[11px] text-slate-500 text-center leading-relaxed">
            {lang === 'ko'
              ? '제품 포장, 매뉴얼 인쇄물 또는 현장 장비 라벨에 부착해 다국어 사양으로 바로 연결하세요.'
              : 'Print on packaging, manuals, or equipment labels for instant multilingual specification lookup.'}
          </p>
        </div>

        {/* Copy URL */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={shareUrl}
              className="flex-1 text-xs font-mono bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-slate-700 outline-none"
            />
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              <span>{copied ? (lang === 'ko' ? '복사됨' : 'Copied') : (lang === 'ko' ? '복사' : 'Copy')}</span>
            </button>
          </div>

          {gs1Link && (
            <div className="space-y-1 text-[11px] text-slate-500">
              <div className="font-mono truncate">
                {lang === 'ko' ? 'GS1 바코드 진입점: ' : 'GS1 barcode resolver: '}
                <a href={`${SITE_ORIGIN}/01/${product.gtin}`} className="underline hover:text-slate-800" target="_blank" rel="noopener noreferrer">
                  {SITE_ORIGIN}/01/{product.gtin}
                </a>
              </div>
              <div className="font-mono truncate text-slate-400">{gs1Link}</div>
            </div>
          )}
          <p className="text-[11px] text-slate-400 leading-relaxed">
            {lang === 'ko'
              ? `고유 실경로 링크입니다. 서지 메타데이터·요약은 ${LICENCE_NAME}, 원문 매뉴얼 권리는 각 제조사에 있습니다.`
              : `This is the dossier's own canonical path. Metadata and summaries are ${LICENCE_NAME}; manuals remain with their manufacturers.`}
          </p>
        </div>

        {/* Download Actions */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 border border-slate-200 hover:border-slate-300 bg-white text-slate-800 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Download size={14} />
            <span>PNG</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadSvg}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            <Download size={14} />
            <span>SVG (Print)</span>
          </button>
        </div>
      </div>
    </div>
  );
}
