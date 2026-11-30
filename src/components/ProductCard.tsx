import { ArrowUpRight, Bookmark, Check, Scale } from 'lucide-react';
import { ProductDossier, UILanguage } from '../types';
import { CATEGORY_LABELS, STATUS_LABELS, UI_COPY } from '../i18n/translations';
import ProductSchematicVisual from './ProductSchematicVisual';
import { productPath } from '../router';

interface ProductCardProps {
  product: ProductDossier;
  lang: UILanguage;
  isCompared: boolean;
  isSaved: boolean;
  onOpen: (id: string) => void;
  onToggleCompare: (id: string) => void;
  onToggleSave: (product: ProductDossier) => void;
}

export default function ProductCard({
  product,
  lang,
  isCompared,
  isSaved,
  onOpen,
  onToggleCompare,
  onToggleSave,
}: ProductCardProps) {
  const t = UI_COPY[lang];
  const categoryLabel = CATEGORY_LABELS[product.category][lang];
  const statusInfo = STATUS_LABELS[product.infoStatus];
  const displayName = lang === 'ko' ? product.nameKo : product.name;
  const displaySummary = lang === 'ko' ? product.summaryKo : product.summaryEn;
  const href = productPath(product.id, lang);
  const open = (event: React.MouseEvent) => {
    event.preventDefault();
    onOpen(product.id);
  };

  const statusTextColor =
    statusInfo.tone === 'emerald'
      ? 'text-emerald-700'
      : statusInfo.tone === 'sky'
      ? 'text-blue-700'
      : statusInfo.tone === 'amber'
      ? 'text-amber-700'
      : statusInfo.tone === 'rose'
      ? 'text-red-700'
      : 'text-slate-600';

  return (
    <article className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-colors hover:border-slate-300">
      <a
        href={href}
        onClick={open}
        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 cursor-pointer block w-full"
      >
        <ProductSchematicVisual
          category={product.category}
          modelNumber={product.modelNumber}
          manufacturer={product.manufacturer}
          imageUrl={product.imageUrl}
          alt={displayName}
          className="w-full h-44"
        />
      </a>

      <div className="p-5 flex-1 flex flex-col gap-3">
        {/* Quiet unboxed kicker metadata (zero-pill discipline) */}
        <div className="flex items-center flex-wrap gap-x-2 gap-y-1 text-xs text-slate-500">
          <span className="font-semibold text-slate-700">{product.brand}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums text-slate-800">{product.modelNumber}</span>
          <span aria-hidden="true">·</span>
          <span className={`font-medium ${statusTextColor}`}>{statusInfo[lang]}</span>
        </div>

        {/* Title: a real link so crawlers and middle-click both work */}
        <a href={href} onClick={open} className="text-left cursor-pointer group">
          <h3 className="text-base font-semibold text-slate-900 leading-snug group-hover:text-blue-700 transition-colors line-clamp-2">
            {displayName}
          </h3>
        </a>

        {/* Concise summary */}
        <p className="text-sm text-slate-600 leading-relaxed line-clamp-2 flex-1">
          {displaySummary}
        </p>

        {/* Unboxed provenance & doc count metadata */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2 text-xs text-slate-500 tabular-nums">
          <div className="flex items-center gap-1.5 truncate">
            <span>{categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span>{product.documents.length} docs</span>
          </div>
          <span className="font-mono shrink-0">{product.lastVerifiedDate}</span>
        </div>

        {/* Clean single-line action bar */}
        <div className="pt-2 flex items-center justify-between gap-2">
          <a
            href={href}
            onClick={open}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 whitespace-nowrap shrink-0 cursor-pointer py-1.5"
          >
            <span>{t.viewDossier}</span>
            <ArrowUpRight size={14} />
          </a>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onToggleCompare(product.id)}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                isCompared
                  ? 'bg-slate-900 border-slate-900 text-white'
                  : 'bg-white border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              {isCompared ? <Check size={12} /> : <Scale size={12} />}
              <span>{isCompared ? t.compareAddedBtn : t.compareAddBtn}</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleSave(product)}
              aria-label={isSaved ? t.bookmarkedBtn : t.bookmarkBtn}
              className={`inline-flex items-center justify-center p-1.5 rounded-md border transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-blue-50 border-blue-200 text-blue-700'
                  : 'bg-white border-slate-200 text-slate-500 hover:text-slate-900 hover:border-slate-300'
              }`}
            >
              <Bookmark size={14} fill={isSaved ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
