import { ArrowUpRight, ExternalLink, Scale, X } from 'lucide-react';
import { ProductDossier, UILanguage } from '../types';
import { CATEGORY_LABELS, STATUS_LABELS } from '../i18n/translations';
import { safeExternalHref } from '../utils/urlSafety';

interface CompareViewProps {
  selectedProducts: ProductDossier[];
  allProducts: ProductDossier[];
  lang: UILanguage;
  onRemoveCompare: (id: string) => void;
  onAddCompare: (id: string) => void;
  onOpenProduct: (id: string) => void;
  onBackToCatalog: () => void;
}

export default function CompareView({
  selectedProducts,
  allProducts,
  lang,
  onRemoveCompare,
  onAddCompare,
  onOpenProduct,
  onBackToCatalog,
}: CompareViewProps) {
  const availableToAdd = allProducts.filter(
    (p) => !selectedProducts.some((sel) => sel.id === p.id)
  );

  // Collect union of spec labels across selected models for transparent row alignment
  const specKeys = Array.from(
    new Set(
      selectedProducts.flatMap((p) =>
        p.specs.map((s) => (lang === 'ko' ? s.labelKo : s.labelEn))
      )
    )
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-2">
          <div className="text-xs font-semibold text-blue-700 uppercase tracking-wider">
            {lang === 'ko' ? '모델 간 중립 사양 대조' : 'Cross-Manufacturer Specification Matrix'}
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            {lang === 'ko' ? '제품 모델 사양·출처 비교' : 'Model Comparison & Provenance Matrix'}
          </h1>
          <p className="text-sm text-slate-600">
            {lang === 'ko'
              ? '최대 3개 모델의 정격 사양, 단위, 원문 출처, 문서 수를 나란히 비교합니다.'
              : 'Compare technical parameters, metric units, source verification tiers, and documentation side-by-side (up to 3 models).'}
          </p>
        </div>

        {selectedProducts.length < 3 && availableToAdd.length > 0 && (
          <div className="flex items-center gap-2">
            <select
              value=""
              onChange={(e) => {
                if (e.target.value) onAddCompare(e.target.value);
              }}
              className="border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 bg-white outline-none focus:border-blue-700"
            >
              <option value="">
                {lang === 'ko' ? '+ 비교 모델 추가 선택' : '+ Add model to compare'}
              </option>
              {availableToAdd.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.brand} · {p.modelNumber}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {selectedProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center space-y-4">
          <Scale size={28} className="mx-auto text-slate-400" />
          <div className="space-y-1">
            <h2 className="text-base font-bold text-slate-900">
              {lang === 'ko' ? '비교함에 담긴 모델이 없습니다' : 'No models selected for comparison'}
            </h2>
            <p className="text-sm text-slate-500">
              {lang === 'ko'
                ? '제품 도감에서 [비교 담기]를 누르거나 위 드롭다운에서 모델을 선택하세요.'
                : 'Select models from the catalog or use the selector above to compare up to 3 dossiers.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            {lang === 'ko' ? '제품 도감으로 이동' : 'Browse Catalog'}
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 align-top">
                <th className="p-5 w-48 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  {lang === 'ko' ? '비교 항목' : 'Attribute'}
                </th>
                {selectedProducts.map((p) => (
                  <th key={p.id} className="p-5 border-l border-slate-200 min-w-[220px]">
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="text-xs font-medium text-slate-500">
                          {p.brand} · <span className="font-mono text-slate-900">{p.modelNumber}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => onOpenProduct(p.id)}
                          className="text-sm font-bold text-slate-900 hover:text-blue-700 text-left inline-flex items-center gap-1 cursor-pointer"
                        >
                          <span>{lang === 'ko' ? p.nameKo : p.name}</span>
                          <ArrowUpRight size={13} className="shrink-0" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveCompare(p.id)}
                        aria-label="Remove from comparison"
                        className="p-1 text-slate-400 hover:text-slate-700 rounded cursor-pointer"
                      >
                        <X size={15} />
                      </button>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              <tr>
                <td className="p-4 font-semibold text-slate-700 bg-slate-50/50">
                  {lang === 'ko' ? '분야' : 'Domain'}
                </td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-l border-slate-100 text-slate-700">
                    {CATEGORY_LABELS[p.category][lang]}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 bg-slate-50/50">
                  {lang === 'ko' ? '정보 상태' : 'Verification Status'}
                </td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-l border-slate-100 font-medium text-slate-900">
                    {STATUS_LABELS[p.infoStatus][lang]}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 bg-slate-50/50">
                  {lang === 'ko' ? '최종 확인일' : 'Last Verified'}
                </td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-l border-slate-100 font-mono tabular-nums text-slate-700">
                    {p.lastVerifiedDate}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="p-4 font-semibold text-slate-700 bg-slate-50/50">
                  {lang === 'ko' ? '연결 매뉴얼' : 'Linked Manuals'}
                </td>
                {selectedProducts.map((p) => (
                  <td key={p.id} className="p-4 border-l border-slate-100 tabular-nums">
                    <a
                      href={safeExternalHref(p.officialPageUrl)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                    >
                      <span>{p.documents.length} docs</span>
                      <ExternalLink size={12} />
                    </a>
                  </td>
                ))}
              </tr>
              {specKeys.map((specLabel) => (
                <tr key={specLabel}>
                  <td className="p-4 font-medium text-slate-700 bg-slate-50/50">{specLabel}</td>
                  {selectedProducts.map((p) => {
                    const match = p.specs.find(
                      (s) => (lang === 'ko' ? s.labelKo : s.labelEn) === specLabel
                    );
                    return (
                      <td key={p.id} className="p-4 border-l border-slate-100 font-mono tabular-nums text-slate-900">
                        {match ? `${match.value}${match.unit ? ` ${match.unit}` : ''}` : '—'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
